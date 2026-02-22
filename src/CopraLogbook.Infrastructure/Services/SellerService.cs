using CopraLogbook.Application.DTOs;
using CopraLogbook.Application.Interfaces;
using CopraLogbook.Domain.Entities;
using CopraLogbook.Domain.Enums;
using CopraLogbook.Domain.Exceptions;
using CopraLogbook.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace CopraLogbook.Infrastructure.Services;

public class SellerService : ISellerService
{
    private readonly AppDbContext _db;

    public SellerService(AppDbContext db) => _db = db;

    public async Task<PagedResponse<SellerResponse>> GetAllAsync(PagedRequest request, string? type = null)
    {
        var query = _db.Sellers.AsQueryable();

        if (!string.IsNullOrWhiteSpace(request.Search))
            query = query.Where(s => s.FullName.Contains(request.Search));

        if (!string.IsNullOrWhiteSpace(type) && Enum.TryParse<SellerType>(type, true, out var sellerType))
            query = query.Where(s => s.Type == sellerType);

        var total = await query.CountAsync();
        var items = await query
            .OrderBy(s => s.FullName)
            .Skip((request.Page - 1) * request.PageSize)
            .Take(request.PageSize)
            .Select(s => new SellerResponse(s.Id, s.FullName, s.Address, s.ContactNumber, s.Type.ToString(), s.LogbookPageNumber, s.CreatedAt))
            .ToListAsync();

        return new PagedResponse<SellerResponse>(items, total, request.Page, request.PageSize);
    }

    public async Task<SellerResponse> GetByIdAsync(Guid id)
    {
        var seller = await _db.Sellers.FindAsync(id)
            ?? throw new EntityNotFoundException("Seller", id);
        return new SellerResponse(seller.Id, seller.FullName, seller.Address, seller.ContactNumber, seller.Type.ToString(), seller.LogbookPageNumber, seller.CreatedAt);
    }

    public async Task<SellerProfileResponse> GetProfileAsync(Guid id)
    {
        var seller = await _db.Sellers
            .Include(s => s.Transactions)
            .Include(s => s.Credits)
                .ThenInclude(c => c.Payments)
            .FirstOrDefaultAsync(s => s.Id == id)
            ?? throw new EntityNotFoundException("Seller", id);

        var transactions = seller.Transactions
            .OrderByDescending(t => t.Date)
            .Select(t => new TransactionResponse(
                t.Id, t.SellerId, seller.FullName, t.Date,
                t.WeightKg, t.PricePerKg, t.TotalAmount,
                t.HasCredit, t.SignaturePath, t.Notes, t.CreatedAt))
            .ToList();

        var credits = seller.Credits
            .OrderByDescending(c => c.DateIssued)
            .Select(c => {
                var totalPaid = c.Payments.Sum(p => p.AmountPaid);
                var balance = c.TotalWithInterest - totalPaid;
                return new CreditResponse(
                    c.Id, c.SellerId, c.TransactionId, seller.FullName,
                    c.DateIssued, c.AmountBorrowed, c.InterestRate, c.InterestAmount,
                    c.TotalWithInterest, c.Status.ToString(), c.Remarks, c.IsFinancing,
                    totalPaid, balance, c.CreatedAt);
            })
            .ToList();

        var totalWeightSold = seller.Transactions.Sum(t => t.WeightKg);
        var totalAmountEarned = seller.Transactions.Sum(t => t.TotalAmount);
        var totalBorrowed = seller.Credits.Sum(c => c.TotalWithInterest);
        var totalPaid = seller.Credits.SelectMany(c => c.Payments).Sum(p => p.AmountPaid);
        var outstandingBalance = totalBorrowed - totalPaid;

        return new SellerProfileResponse(
            seller.Id, seller.FullName, seller.Address, seller.ContactNumber,
            seller.Type.ToString(), seller.LogbookPageNumber, seller.CreatedAt,
            transactions, credits,
            totalWeightSold, totalAmountEarned, totalBorrowed, totalPaid, outstandingBalance);
    }

    public async Task<SellerResponse> CreateAsync(CreateSellerRequest request, Guid userId)
    {
        var sellerType = Enum.TryParse<SellerType>(request.Type, true, out var type) ? type : SellerType.Seller;
        
        var seller = new Seller
        {
            FullName = request.FullName,
            Address = request.Address,
            ContactNumber = request.ContactNumber,
            Type = sellerType,
            LogbookPageNumber = request.LogbookPageNumber,
            CreatedBy = userId
        };

        _db.Sellers.Add(seller);
        await _db.SaveChangesAsync();

        return new SellerResponse(seller.Id, seller.FullName, seller.Address, seller.ContactNumber, seller.Type.ToString(), seller.LogbookPageNumber, seller.CreatedAt);
    }

    public async Task<SellerResponse> UpdateAsync(Guid id, UpdateSellerRequest request)
    {
        var seller = await _db.Sellers.FindAsync(id)
            ?? throw new EntityNotFoundException("Seller", id);

        seller.FullName = request.FullName;
        seller.Address = request.Address;
        seller.ContactNumber = request.ContactNumber;
        seller.Type = Enum.TryParse<SellerType>(request.Type, true, out var type) ? type : seller.Type;
        seller.LogbookPageNumber = request.LogbookPageNumber;

        await _db.SaveChangesAsync();
        return new SellerResponse(seller.Id, seller.FullName, seller.Address, seller.ContactNumber, seller.Type.ToString(), seller.LogbookPageNumber, seller.CreatedAt);
    }

    public async Task DeleteAsync(Guid id)
    {
        var seller = await _db.Sellers.FindAsync(id)
            ?? throw new EntityNotFoundException("Seller", id);
        _db.Sellers.Remove(seller); // Soft-deleted by interceptor
        await _db.SaveChangesAsync();
    }

    public async Task<IReadOnlyList<SellerResponse>> CheckDuplicateNameAsync(string fullName, Guid? excludeId = null)
    {
        var normalizedName = fullName.Trim().ToLower();
        var query = _db.Sellers
            .Where(s => s.FullName.ToLower().Contains(normalizedName) || normalizedName.Contains(s.FullName.ToLower()));

        if (excludeId.HasValue)
            query = query.Where(s => s.Id != excludeId.Value);

        var matches = await query
            .Take(5)
            .Select(s => new SellerResponse(s.Id, s.FullName, s.Address, s.ContactNumber, s.Type.ToString(), s.LogbookPageNumber, s.CreatedAt))
            .ToListAsync();

        return matches;
    }
}
