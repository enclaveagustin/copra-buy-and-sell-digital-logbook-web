using CopraLogbook.Application.DTOs;
using CopraLogbook.Application.Interfaces;
using CopraLogbook.Domain.Entities;
using CopraLogbook.Domain.Enums;
using CopraLogbook.Domain.Exceptions;
using CopraLogbook.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using System.Text.Json;

namespace CopraLogbook.Infrastructure.Services;

public class SellerService : ISellerService
{
    private readonly AppDbContext _db;
    private static readonly JsonSerializerOptions _jsonOptions = new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };

    private static List<SackEntry>? DeserializeSackWeights(string? json)
    {
        if (string.IsNullOrEmpty(json)) return null;
        return JsonSerializer.Deserialize<List<SackEntry>>(json, _jsonOptions);
    }

    public SellerService(AppDbContext db) => _db = db;

    public async Task<PagedResponse<SellerResponse>> GetAllAsync(PagedRequest request, string? type = null)
    {
        var query = _db.Sellers.Include(s => s.ParentSeller).AsQueryable();

        if (!string.IsNullOrWhiteSpace(request.Search))
        {
            var searchLower = request.Search.ToLower();
            query = query.Where(s => s.FullName.ToLower().Contains(searchLower));
        }

        if (!string.IsNullOrWhiteSpace(type) && Enum.TryParse<SellerType>(type, true, out var sellerType))
            query = query.Where(s => s.Type == sellerType);

        var total = await query.CountAsync();
        var items = await query
            .OrderBy(s => s.FullName)
            .Skip((request.Page - 1) * request.PageSize)
            .Take(request.PageSize)
            .Select(s => new SellerResponse(s.Id, s.FullName, s.Address, s.ContactNumber,
                s.Type.ToString(), s.LogbookPageNumber, s.AreaName,
                s.ParentSellerId, s.ParentSeller != null ? s.ParentSeller.FullName : null,
                s.SignaturePath,
                s.CreatedAt))
            .ToListAsync();

        return new PagedResponse<SellerResponse>(items, total, request.Page, request.PageSize);
    }

    public async Task<SellerResponse> GetByIdAsync(Guid id)
    {
        var seller = await _db.Sellers.Include(s => s.ParentSeller).FirstOrDefaultAsync(s => s.Id == id)
            ?? throw new EntityNotFoundException("Seller", id);
        return new SellerResponse(seller.Id, seller.FullName, seller.Address, seller.ContactNumber,
            seller.Type.ToString(), seller.LogbookPageNumber, seller.AreaName,
            seller.ParentSellerId, seller.ParentSeller?.FullName,
            seller.SignaturePath,
            seller.CreatedAt);
    }

    public async Task<SellerProfileResponse> GetProfileAsync(Guid id)
    {
        var seller = await _db.Sellers
            .Include(s => s.ParentSeller)
            .Include(s => s.Members).ThenInclude(m => m.Credits).ThenInclude(c => c.Payments)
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
                t.NumberOfSacks, t.GrossWeightKg, t.TareWeight, DeserializeSackWeights(t.SackWeights),
                t.HasCredit, t.SignaturePath, t.Notes, t.CreatedAt))
            .ToList();

        var now = DateTime.UtcNow;
        var credits = seller.Credits
            .OrderByDescending(c => c.DateIssued)
            .Select(c => {
                var monthsElapsed = Credit.GetMonthsElapsed(c.DateIssued, now);
                var interest10 = Math.Round(c.AmountBorrowed * 0.10m, 2);
                var interest20 = Math.Round(c.AmountBorrowed * 0.20m, 2);

                decimal interestRate, interestAmount, totalWithInterest;
                if (c.Status == CreditStatus.Paid)
                {
                    interestRate = c.InterestRate;
                    interestAmount = c.InterestAmount;
                    totalWithInterest = c.TotalWithInterest;
                }
                else
                {
                    if (monthsElapsed <= 1)
                    {
                        // Grace period — no interest within 1 month
                        interestRate = 0m;
                        interestAmount = 0m;
                    }
                    else if (monthsElapsed > 8)
                    {
                        interestRate = 0.20m;
                        interestAmount = interest20;
                    }
                    else
                    {
                        interestRate = 0.10m;
                        interestAmount = interest10;
                    }
                    totalWithInterest = c.AmountBorrowed + interestAmount;
                }

                var totalPaid = c.Payments.Sum(p => p.AmountPaid);
                var balance = totalWithInterest - totalPaid;
                return new CreditResponse(
                    c.Id, c.SellerId, c.TransactionId, seller.FullName,
                    c.DateIssued, c.AmountBorrowed, interestRate, interestAmount,
                    totalWithInterest, c.Status.ToString(), c.Remarks, c.IsFinancing,
                    totalPaid, Math.Max(balance, 0), c.CreatedAt,
                    interest10, interest20, monthsElapsed);
            })
            .ToList();

        // Koprasero members
        var members = seller.Members
            .Where(m => !m.IsDeleted)
            .OrderBy(m => m.FullName)
            .Select(m => {
                var totalBorrowed = m.Credits.Sum(c => c.TotalWithInterest);
                var totalMemberPaid = m.Credits.SelectMany(c => c.Payments).Sum(p => p.AmountPaid);
                return new SellerMemberResponse(m.Id, m.FullName, m.Address, m.ContactNumber,
                    m.Type.ToString(), m.LogbookPageNumber, m.AreaName,
                    totalBorrowed - totalMemberPaid, m.CreatedAt);
            })
            .ToList();

        var totalWeightSold = seller.Transactions.Sum(t => t.WeightKg);
        var totalAmountEarned = seller.Transactions.Sum(t => t.TotalAmount);
        var totalBorrowedAll = credits.Sum(c => c.TotalWithInterest);
        var totalPaidAll = credits.Sum(c => c.TotalPaid);
        var outstandingBalance = totalBorrowedAll - totalPaidAll;

        return new SellerProfileResponse(
            seller.Id, seller.FullName, seller.Address, seller.ContactNumber,
            seller.Type.ToString(), seller.LogbookPageNumber, seller.AreaName,
            seller.ParentSellerId, seller.ParentSeller?.FullName, seller.SignaturePath,
            seller.CreatedAt,
            transactions, credits, members,
            totalWeightSold, totalAmountEarned, totalBorrowedAll, totalPaidAll, outstandingBalance);
    }

    public async Task<SellerResponse> CreateAsync(CreateSellerRequest request, Guid userId)
    {
        var sellerType = Enum.TryParse<SellerType>(request.Type, true, out var type) ? type : SellerType.Seller;

        // Validate parent seller if provided
        Seller? parentSeller = null;
        if (request.ParentSellerId.HasValue)
        {
            parentSeller = await _db.Sellers.FindAsync(request.ParentSellerId.Value)
                ?? throw new EntityNotFoundException("Parent Seller (Koprasero)", request.ParentSellerId.Value);
            if (parentSeller.Type != SellerType.Koprasero)
                throw new BusinessRuleException("Parent seller must be a Koprasero.");
            // Koprasero sub-hierarchy: only Koprasero types can be parents
        }
        
        var seller = new Seller
        {
            FullName = request.FullName,
            Address = request.Address,
            ContactNumber = request.ContactNumber,
            Type = sellerType,
            LogbookPageNumber = request.LogbookPageNumber,
            AreaName = request.AreaName,
            ParentSellerId = request.ParentSellerId,
            CreatedBy = userId
        };

        _db.Sellers.Add(seller);
        await _db.SaveChangesAsync();

        return new SellerResponse(seller.Id, seller.FullName, seller.Address, seller.ContactNumber,
            seller.Type.ToString(), seller.LogbookPageNumber, seller.AreaName,
            seller.ParentSellerId, parentSeller?.FullName,
            seller.SignaturePath,
            seller.CreatedAt);
    }

    public async Task<SellerResponse> UpdateAsync(Guid id, UpdateSellerRequest request)
    {
        var seller = await _db.Sellers.Include(s => s.ParentSeller).FirstOrDefaultAsync(s => s.Id == id)
            ?? throw new EntityNotFoundException("Seller", id);

        seller.FullName = request.FullName;
        seller.Address = request.Address;
        seller.ContactNumber = request.ContactNumber;
        seller.Type = Enum.TryParse<SellerType>(request.Type, true, out var type) ? type : seller.Type;
        seller.LogbookPageNumber = request.LogbookPageNumber;
        seller.AreaName = request.AreaName;
        // Validate parent seller if provided
        if (request.ParentSellerId.HasValue)
        {
            if (request.ParentSellerId.Value == id)
                throw new BusinessRuleException("A seller cannot be assigned under itself.");
            var parentSeller = await _db.Sellers.FindAsync(request.ParentSellerId.Value)
                ?? throw new EntityNotFoundException("Parent Seller (Koprasero)", request.ParentSellerId.Value);
            if (parentSeller.Type != SellerType.Koprasero)
                throw new BusinessRuleException("Parent seller must be a Koprasero.");
        }
        seller.ParentSellerId = request.ParentSellerId;

        await _db.SaveChangesAsync();

        // Reload parent name
        if (seller.ParentSellerId.HasValue && seller.ParentSeller == null)
            await _db.Entry(seller).Reference(s => s.ParentSeller).LoadAsync();

        return new SellerResponse(seller.Id, seller.FullName, seller.Address, seller.ContactNumber,
            seller.Type.ToString(), seller.LogbookPageNumber, seller.AreaName,
            seller.ParentSellerId, seller.ParentSeller?.FullName,
            seller.SignaturePath,
            seller.CreatedAt);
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
            .Include(s => s.ParentSeller)
            .Where(s => s.FullName.ToLower().Contains(normalizedName) || normalizedName.Contains(s.FullName.ToLower()));

        if (excludeId.HasValue)
            query = query.Where(s => s.Id != excludeId.Value);

        var matches = await query
            .Take(5)
            .Select(s => new SellerResponse(s.Id, s.FullName, s.Address, s.ContactNumber,
                s.Type.ToString(), s.LogbookPageNumber, s.AreaName,
                s.ParentSellerId, s.ParentSeller != null ? s.ParentSeller.FullName : null,
                s.SignaturePath,
                s.CreatedAt))
            .ToListAsync();

        return matches;
    }

    public async Task<SellerResponse> TransferMemberAsync(TransferMemberRequest request)
    {
        var member = await _db.Sellers.Include(s => s.ParentSeller).FirstOrDefaultAsync(s => s.Id == request.MemberSellerId)
            ?? throw new EntityNotFoundException("Member Seller", request.MemberSellerId);

        var newParent = await _db.Sellers.FindAsync(request.NewParentSellerId)
            ?? throw new EntityNotFoundException("New Parent Seller (Koprasero)", request.NewParentSellerId);

        if (newParent.Type != SellerType.Koprasero)
            throw new BusinessRuleException("New parent seller must be a Koprasero.");

        member.ParentSellerId = request.NewParentSellerId;
        await _db.SaveChangesAsync();

        return new SellerResponse(member.Id, member.FullName, member.Address, member.ContactNumber,
            member.Type.ToString(), member.LogbookPageNumber, member.AreaName,
            member.ParentSellerId, newParent.FullName,
            member.SignaturePath,
            member.CreatedAt);
    }

    public async Task<SellerResponse> UploadSignatureAsync(Guid id, string filePath)
    {
        var seller = await _db.Sellers.Include(s => s.ParentSeller).FirstOrDefaultAsync(s => s.Id == id)
            ?? throw new EntityNotFoundException("Seller", id);
        seller.SignaturePath = filePath;
        await _db.SaveChangesAsync();
        return new SellerResponse(seller.Id, seller.FullName, seller.Address, seller.ContactNumber,
            seller.Type.ToString(), seller.LogbookPageNumber, seller.AreaName,
            seller.ParentSellerId, seller.ParentSeller?.FullName,
            seller.SignaturePath,
            seller.CreatedAt);
    }
}
