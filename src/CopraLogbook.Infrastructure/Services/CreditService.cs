using CopraLogbook.Application.DTOs;
using CopraLogbook.Application.Interfaces;
using CopraLogbook.Domain.Entities;
using CopraLogbook.Domain.Enums;
using CopraLogbook.Domain.Exceptions;
using CopraLogbook.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace CopraLogbook.Infrastructure.Services;

public class CreditService : ICreditService
{
    private readonly AppDbContext _db;

    public CreditService(AppDbContext db) => _db = db;

    public async Task<PagedResponse<CreditResponse>> GetAllAsync(PagedRequest request, string? status = null, bool? isFinancing = null)
    {
        var query = _db.Credits
            .Include(c => c.Seller)
            .Include(c => c.Transaction)
            .Include(c => c.Payments)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(status) && Enum.TryParse<CreditStatus>(status, true, out var statusEnum))
            query = query.Where(c => c.Status == statusEnum);

        if (isFinancing.HasValue)
            query = query.Where(c => c.IsFinancing == isFinancing.Value);

        if (!string.IsNullOrWhiteSpace(request.Search))
        {
            var searchLower = request.Search.ToLower();
            query = query.Where(c => c.Seller!.FullName.ToLower().Contains(searchLower));
        }

        var total = await query.CountAsync();
        var items = await query
            .OrderByDescending(c => c.DateIssued)
            .Skip((request.Page - 1) * request.PageSize)
            .Take(request.PageSize)
            .ToListAsync();

        var responses = items.Select(MapToResponse).ToList();

        return new PagedResponse<CreditResponse>(responses, total, request.Page, request.PageSize);
    }

    public async Task<PagedResponse<CreditResponse>> GetBySellerAsync(Guid sellerId, PagedRequest request)
    {
        var query = _db.Credits
            .Include(c => c.Seller)
            .Include(c => c.Transaction)
            .Include(c => c.Payments)
            .Where(c => c.SellerId == sellerId);

        var total = await query.CountAsync();
        var items = await query
            .OrderByDescending(c => c.DateIssued)
            .Skip((request.Page - 1) * request.PageSize)
            .Take(request.PageSize)
            .ToListAsync();

        var responses = items.Select(MapToResponse).ToList();

        return new PagedResponse<CreditResponse>(responses, total, request.Page, request.PageSize);
    }

    public async Task<CreditResponse> GetByIdAsync(Guid id)
    {
        var c = await _db.Credits
            .Include(c => c.Seller)
            .Include(c => c.Transaction)
            .Include(c => c.Payments)
            .FirstOrDefaultAsync(c => c.Id == id)
            ?? throw new EntityNotFoundException("Credit", id);

        return MapToResponse(c);
    }

    public async Task<CreditResponse> CreateAsync(CreateCreditRequest request, Guid userId)
    {
        // Verify seller exists
        var seller = await _db.Sellers.FindAsync(request.SellerId)
            ?? throw new EntityNotFoundException("Seller", request.SellerId);

        Transaction? transaction = null;
        
        // If TransactionId provided, verify and validate
        if (request.TransactionId.HasValue)
        {
            transaction = await _db.Transactions.FindAsync(request.TransactionId.Value)
                ?? throw new EntityNotFoundException("Transaction", request.TransactionId.Value);

            // Verify no credit exists already for this transaction
            if (await _db.Credits.AnyAsync(c => c.TransactionId == request.TransactionId))
                throw new BusinessRuleException("A credit record already exists for this transaction.");

            // Verify amount doesn't exceed transaction total
            if (request.AmountBorrowed > transaction.TotalAmount)
                throw new BusinessRuleException("Credit amount cannot exceed the transaction total amount.");
        }

        var credit = new Credit
        {
            SellerId = request.SellerId,
            TransactionId = request.TransactionId,
            DateIssued = request.DateIssued,
            AmountBorrowed = request.AmountBorrowed,
            Remarks = request.Remarks,
            IsFinancing = request.IsFinancing,
            CreatedBy = userId
        };

        credit.ComputeInterest(DateTime.UtcNow);

        _db.Credits.Add(credit);

        // Update transaction flag if applicable
        if (transaction != null)
            transaction.HasCredit = true;

        await _db.SaveChangesAsync();

        var interest10 = Math.Round(credit.AmountBorrowed * 0.10m, 2);
        var interest20 = Math.Round(credit.AmountBorrowed * 0.20m, 2);
        var months = Credit.GetMonthsElapsed(credit.DateIssued, DateTime.UtcNow);

        return new CreditResponse(
            credit.Id, credit.SellerId, credit.TransactionId, seller.FullName,
            credit.DateIssued, credit.AmountBorrowed, credit.InterestRate, credit.InterestAmount,
            credit.TotalWithInterest, credit.Status.ToString(), credit.Remarks, credit.IsFinancing,
            0m, credit.TotalWithInterest, credit.CreatedAt,
            interest10, interest20, months);
    }

    public async Task<CreditResponse> CreateFinancingAsync(CreateFinancingRequest request, Guid userId)
    {
        // Verify seller exists
        var seller = await _db.Sellers.FindAsync(request.SellerId)
            ?? throw new EntityNotFoundException("Seller", request.SellerId);

        var credit = new Credit
        {
            SellerId = request.SellerId,
            TransactionId = null,
            DateIssued = request.DateIssued,
            AmountBorrowed = request.AmountBorrowed,
            Remarks = request.Remarks,
            IsFinancing = true,
            CreatedBy = userId
        };

        credit.ComputeInterest(DateTime.UtcNow);

        _db.Credits.Add(credit);
        await _db.SaveChangesAsync();

        var interest10 = Math.Round(credit.AmountBorrowed * 0.10m, 2);
        var interest20 = Math.Round(credit.AmountBorrowed * 0.20m, 2);
        var months = Credit.GetMonthsElapsed(credit.DateIssued, DateTime.UtcNow);

        return new CreditResponse(
            credit.Id, credit.SellerId, null, seller.FullName,
            credit.DateIssued, credit.AmountBorrowed, credit.InterestRate, credit.InterestAmount,
            credit.TotalWithInterest, credit.Status.ToString(), credit.Remarks, credit.IsFinancing,
            0m, credit.TotalWithInterest, credit.CreatedAt,
            interest10, interest20, months);
    }

    public async Task<CreditResponse> UpdateAsync(Guid id, UpdateCreditRequest request)
    {
        var credit = await _db.Credits
            .Include(c => c.Seller)
            .Include(c => c.Payments)
            .FirstOrDefaultAsync(c => c.Id == id)
            ?? throw new EntityNotFoundException("Credit", id);

        if (credit.Status == CreditStatus.Paid)
            throw new BusinessRuleException("Cannot edit a fully paid credit.");

        credit.DateIssued = request.DateIssued;
        credit.AmountBorrowed = request.AmountBorrowed;
        credit.Remarks = request.Remarks;
        credit.ComputeInterest(DateTime.UtcNow);

        await _db.SaveChangesAsync();

        return MapToResponse(credit);
    }

    public async Task DeleteAsync(Guid id)
    {
        var credit = await _db.Credits
            .Include(c => c.Payments)
            .FirstOrDefaultAsync(c => c.Id == id)
            ?? throw new EntityNotFoundException("Credit", id);

        if (!credit.IsFinancing)
            throw new BusinessRuleException("Only standalone financing entries can be deleted.");

        if (credit.Payments.Count > 0)
            throw new BusinessRuleException("Cannot delete a financing entry that already has payments recorded.");

        credit.IsDeleted = true;
        await _db.SaveChangesAsync();
    }

    public async Task<CreditResponse> ConsolidateAsync(ConsolidateCreditsRequest request, Guid userId)
    {
        if (request.CreditIds == null || request.CreditIds.Count < 2)
            throw new BusinessRuleException("Select at least 2 credits to consolidate.");

        var credits = await _db.Credits
            .Include(c => c.Seller)
            .Include(c => c.Payments)
            .Where(c => request.CreditIds.Contains(c.Id))
            .ToListAsync();

        if (credits.Count != request.CreditIds.Count)
            throw new BusinessRuleException("One or more selected credits were not found.");

        var sellerId = credits[0].SellerId;
        if (credits.Any(c => c.SellerId != sellerId))
            throw new BusinessRuleException("All selected credits must belong to the same seller.");

        if (credits.Any(c => c.Status == CreditStatus.Paid))
            throw new BusinessRuleException("Only unpaid or partially paid credits can be consolidated.");

        var now = DateTime.UtcNow;
        decimal totalPrincipal = 0m;

        // Sum up the original principal (AmountBorrowed) of each credit.
        // Interest will be applied once on the consolidated total — not per individual entry.
        foreach (var credit in credits)
        {
            credit.ComputeInterest(now);
            var alreadyPaid = credit.Payments.Sum(p => p.AmountPaid);
            // Remaining principal contribution: original amount minus any partial payments toward principal
            // Use outstanding balance but subtract existing interest to get back to principal owed
            var interestAlreadyApplied = credit.InterestAmount;
            var totalPaidMinusInterest = Math.Max(alreadyPaid - interestAlreadyApplied, 0m);
            var principalRemaining = Math.Max(credit.AmountBorrowed - totalPaidMinusInterest, 0m);
            totalPrincipal += Math.Round(principalRemaining, 2);

            // Zero out this credit with a consolidation payment
            var totalWithInterest = credit.TotalWithInterest;
            var balanceRemaining = Math.Round(totalWithInterest - alreadyPaid, 2);
            var payment = new CopraLogbook.Domain.Entities.Payment
            {
                CreditId = credit.Id,
                PaymentDate = now,
                AmountPaid = balanceRemaining,
                BalanceRemaining = 0m,
                CreatedBy = userId,
            };
            _db.Payments.Add(payment);
            credit.Status = CreditStatus.Paid;
        }

        // Use the latest DateIssued as the new credit's issue date
        var latestDate = credits.Max(c => c.DateIssued);
        var seller = credits[0].Seller!;

        var consolidated = new CopraLogbook.Domain.Entities.Credit
        {
            SellerId = sellerId,
            TransactionId = null,
            DateIssued = latestDate,
            AmountBorrowed = totalPrincipal,
            Remarks = string.IsNullOrWhiteSpace(request.Remarks)
                ? $"Consolidated from {credits.Count} credit entries"
                : request.Remarks,
            IsFinancing = true,
            CreatedBy = userId,
        };
        consolidated.ComputeInterest(now);
        _db.Credits.Add(consolidated);

        await _db.SaveChangesAsync();

        return MapToResponse(consolidated);
    }

    /// <summary>
    /// Maps a Credit entity to CreditResponse with dynamically computed interest
    /// based on months elapsed since DateIssued.
    /// </summary>
    private static CreditResponse MapToResponse(Credit c)
    {
        var now = DateTime.UtcNow;
        var monthsElapsed = Credit.GetMonthsElapsed(c.DateIssued, now);
        var interest10 = Math.Round(c.AmountBorrowed * 0.10m, 2);
        var interest20 = Math.Round(c.AmountBorrowed * 0.20m, 2);

        // If credit is fully paid, use stored values (locked at time of final payment)
        decimal interestRate, interestAmount, totalWithInterest;
        if (c.Status == CreditStatus.Paid)
        {
            interestRate = c.InterestRate;
            interestAmount = c.InterestAmount;
            totalWithInterest = c.TotalWithInterest;
        }
        else
        {
            // Dynamic recomputation based on months elapsed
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
            c.Id, c.SellerId, c.TransactionId, c.Seller?.FullName ?? "Unknown",
            c.DateIssued, c.AmountBorrowed, interestRate, interestAmount,
            totalWithInterest, c.Status.ToString(), c.Remarks, c.IsFinancing,
            totalPaid, Math.Max(balance, 0), c.CreatedAt,
            interest10, interest20, monthsElapsed);
    }
}
