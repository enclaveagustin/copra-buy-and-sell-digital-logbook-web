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

    public async Task<PagedResponse<CreditResponse>> GetAllAsync(PagedRequest request, string? status = null)
    {
        var query = _db.Credits
            .Include(c => c.Transaction).ThenInclude(t => t!.Seller)
            .Include(c => c.Payments)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(status) && Enum.TryParse<CreditStatus>(status, true, out var statusEnum))
            query = query.Where(c => c.Status == statusEnum);

        if (!string.IsNullOrWhiteSpace(request.Search))
            query = query.Where(c => c.Transaction!.Seller!.FullName.Contains(request.Search));

        var total = await query.CountAsync();
        var items = await query
            .OrderByDescending(c => c.CreatedAt)
            .Skip((request.Page - 1) * request.PageSize)
            .Take(request.PageSize)
            .ToListAsync();

        var responses = items.Select(c =>
        {
            var totalPaid = c.Payments.Sum(p => p.AmountPaid);
            var balance = c.TotalWithInterest - totalPaid;
            return new CreditResponse(
                c.Id, c.TransactionId, c.Transaction?.Seller?.FullName ?? "Unknown",
                c.AmountBorrowed, c.InterestRate, c.InterestAmount,
                c.TotalWithInterest, c.Status.ToString(), c.Remarks,
                totalPaid, balance, c.CreatedAt);
        }).ToList();

        return new PagedResponse<CreditResponse>(responses, total, request.Page, request.PageSize);
    }

    public async Task<CreditResponse> GetByIdAsync(Guid id)
    {
        var c = await _db.Credits
            .Include(c => c.Transaction).ThenInclude(t => t!.Seller)
            .Include(c => c.Payments)
            .FirstOrDefaultAsync(c => c.Id == id)
            ?? throw new EntityNotFoundException("Credit", id);

        var totalPaid = c.Payments.Sum(p => p.AmountPaid);
        var balance = c.TotalWithInterest - totalPaid;

        return new CreditResponse(
            c.Id, c.TransactionId, c.Transaction?.Seller?.FullName ?? "Unknown",
            c.AmountBorrowed, c.InterestRate, c.InterestAmount,
            c.TotalWithInterest, c.Status.ToString(), c.Remarks,
            totalPaid, balance, c.CreatedAt);
    }

    public async Task<CreditResponse> CreateAsync(CreateCreditRequest request, Guid userId)
    {
        // Verify transaction exists
        var transaction = await _db.Transactions.Include(t => t.Seller)
            .FirstOrDefaultAsync(t => t.Id == request.TransactionId)
            ?? throw new EntityNotFoundException("Transaction", request.TransactionId);

        // Verify no credit exists already for this transaction
        if (await _db.Credits.AnyAsync(c => c.TransactionId == request.TransactionId))
            throw new BusinessRuleException("A credit record already exists for this transaction.");

        // Verify amount doesn't exceed transaction total
        if (request.AmountBorrowed > transaction.TotalAmount)
            throw new BusinessRuleException("Credit amount cannot exceed the transaction total amount.");

        var credit = new Credit
        {
            TransactionId = request.TransactionId,
            AmountBorrowed = request.AmountBorrowed,
            Remarks = request.Remarks,
            CreatedBy = userId
        };

        // Auto-compute 10% interest
        credit.ComputeInterest();

        _db.Credits.Add(credit);

        // Update transaction flag
        transaction.HasCredit = true;

        await _db.SaveChangesAsync();

        return new CreditResponse(
            credit.Id, credit.TransactionId, transaction.Seller?.FullName ?? "Unknown",
            credit.AmountBorrowed, credit.InterestRate, credit.InterestAmount,
            credit.TotalWithInterest, credit.Status.ToString(), credit.Remarks,
            0m, credit.TotalWithInterest, credit.CreatedAt);
    }
}
