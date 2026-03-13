using CopraLogbook.Application.DTOs;
using CopraLogbook.Application.Interfaces;
using CopraLogbook.Domain.Entities;
using CopraLogbook.Domain.Exceptions;
using CopraLogbook.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using System.Text.Json;

namespace CopraLogbook.Infrastructure.Services;

public class TransactionService : ITransactionService
{
    private readonly AppDbContext _db;
    private readonly IPriceHistoryService _priceService;
    private readonly ICreditService _creditService;
    private readonly IConfiguration _config;

    public TransactionService(AppDbContext db, IPriceHistoryService priceService,
        ICreditService creditService, IConfiguration config)
    {
        _db = db;
        _priceService = priceService;
        _creditService = creditService;
        _config = config;
    }

    private static readonly JsonSerializerOptions _jsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    private static List<SackEntry>? DeserializeSackWeights(string? json)
    {
        if (string.IsNullOrEmpty(json)) return null;
        return JsonSerializer.Deserialize<List<SackEntry>>(json, _jsonOptions);
    }

    private static TransactionResponse ToResponse(Transaction t, string sellerName) =>
        new(t.Id, t.SellerId, sellerName, t.Date,
            t.WeightKg, t.PricePerKg, t.TotalAmount,
            t.NumberOfSacks, t.GrossWeightKg, t.TareWeight, DeserializeSackWeights(t.SackWeights),
            t.HasCredit, t.SignaturePath, t.Notes, t.CreatedAt);

    public async Task<PagedResponse<TransactionResponse>> GetAllAsync(
        PagedRequest request, Guid? sellerId = null, DateTime? fromDate = null, DateTime? toDate = null)
    {
        var query = _db.Transactions.Include(t => t.Seller).AsQueryable();

        if (sellerId.HasValue)
            query = query.Where(t => t.SellerId == sellerId.Value);
        if (fromDate.HasValue)
            query = query.Where(t => t.Date >= fromDate.Value);
        if (toDate.HasValue)
            query = query.Where(t => t.Date <= toDate.Value);
        if (!string.IsNullOrWhiteSpace(request.Search))
            query = query.Where(t => t.Seller!.FullName.Contains(request.Search));

        var total = await query.CountAsync();
        var items = await query
            .OrderByDescending(t => t.Date)
            .ThenByDescending(t => t.CreatedAt)
            .Skip((request.Page - 1) * request.PageSize)
            .Take(request.PageSize)
            .ToListAsync();

        var responses = items.Select(t => ToResponse(t, t.Seller!.FullName)).ToList();

        return new PagedResponse<TransactionResponse>(responses, total, request.Page, request.PageSize);
    }

    public async Task<TransactionResponse> GetByIdAsync(Guid id)
    {
        var t = await _db.Transactions.Include(t => t.Seller)
            .FirstOrDefaultAsync(t => t.Id == id)
            ?? throw new EntityNotFoundException("Transaction", id);

        return ToResponse(t, t.Seller!.FullName);
    }

    public async Task<TransactionResponse> CreateAsync(CreateTransactionRequest request, Guid userId)
    {
        // Validate seller exists
        var seller = await _db.Sellers.FindAsync(request.SellerId)
            ?? throw new EntityNotFoundException("Seller", request.SellerId);

        if (request.SackEntries == null || request.SackEntries.Count == 0)
            throw new BusinessRuleException("At least one sack entry is required.");

        // Get current price
        var currentPrice = await _priceService.GetCurrentPriceAsync()
            ?? throw new BusinessRuleException("No price set. Please set a price before creating transactions.");

        // Compute sack-based weights
        var numberOfSacks = request.SackEntries.Sum(e => e.Sacks);
        var grossWeightKg = request.SackEntries.Sum(e => e.WeightKg);

        // Tare deduction: >1 sack = sacks × 0.3; 1 sack = 0.5
        decimal tareWeight = numberOfSacks > 1
            ? Math.Round(numberOfSacks * 0.3m, 0, MidpointRounding.AwayFromZero)
            : 0.5m;

        var netWeightKg = grossWeightKg - tareWeight;
        if (netWeightKg <= 0)
            throw new BusinessRuleException("Net weight after tare deduction must be greater than 0.");

        var totalAmount = Math.Round(netWeightKg * currentPrice.PricePerKg, 2);
        var sackWeightsJson = JsonSerializer.Serialize(request.SackEntries, _jsonOptions);

        var transaction = new Transaction
        {
            SellerId = request.SellerId,
            Date = request.Date,
            WeightKg = netWeightKg,
            PricePerKg = currentPrice.PricePerKg,
            TotalAmount = totalAmount,
            NumberOfSacks = numberOfSacks,
            GrossWeightKg = grossWeightKg,
            TareWeight = tareWeight,
            SackWeights = sackWeightsJson,
            HasCredit = request.HasCredit,
            Notes = request.Notes,
            CreatedBy = userId
        };

        _db.Transactions.Add(transaction);
        await _db.SaveChangesAsync();

        // Auto-create credit if HasCredit
        if (request.HasCredit && request.CreditAmount.HasValue)
        {
            if (request.CreditAmount.Value > totalAmount)
                throw new BusinessRuleException("Credit amount cannot exceed total transaction amount.");

            await _creditService.CreateAsync(
                new CreateCreditRequest(request.SellerId, transaction.Id, request.Date, request.CreditAmount.Value, null, false), userId);

            // Reload to get HasCredit flag
            transaction.HasCredit = true;
            await _db.SaveChangesAsync();
        }

        return ToResponse(transaction, seller.FullName);
    }

    public async Task<TransactionResponse> UpdateAsync(Guid id, UpdateTransactionRequest request)
    {
        var t = await _db.Transactions.Include(t => t.Seller)
            .FirstOrDefaultAsync(t => t.Id == id)
            ?? throw new EntityNotFoundException("Transaction", id);

        t.Date = request.Date;
        t.Notes = request.Notes;
        await _db.SaveChangesAsync();

        return ToResponse(t, t.Seller!.FullName);
    }

    public async Task DeleteAsync(Guid id)
    {
        var transaction = await _db.Transactions.FindAsync(id)
            ?? throw new EntityNotFoundException("Transaction", id);
        _db.Transactions.Remove(transaction);
        await _db.SaveChangesAsync();
    }

    public async Task<string> SaveSignatureAsync(Guid transactionId, Stream fileStream, string fileName)
    {
        var transaction = await _db.Transactions.FindAsync(transactionId)
            ?? throw new EntityNotFoundException("Transaction", transactionId);

        var signaturePath = _config["FileStorage:SignaturePath"]
            ?? Path.Combine(Directory.GetCurrentDirectory(), "signatures");

        Directory.CreateDirectory(signaturePath);

        var extension = Path.GetExtension(fileName).ToLowerInvariant();
        if (extension != ".png" && extension != ".jpg" && extension != ".jpeg")
            throw new BusinessRuleException("Only PNG and JPG signature files are allowed.");

        var savedFileName = $"{transactionId}{extension}";
        var fullPath = Path.Combine(signaturePath, savedFileName);

        using (var fs = new FileStream(fullPath, FileMode.Create))
        {
            await fileStream.CopyToAsync(fs);
        }

        transaction.SignaturePath = savedFileName;
        await _db.SaveChangesAsync();

        return savedFileName;
    }
}
