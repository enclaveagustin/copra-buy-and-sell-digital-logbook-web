using CopraLogbook.Application.DTOs;
using CopraLogbook.Application.Interfaces;
using CopraLogbook.Domain.Entities;
using CopraLogbook.Domain.Enums;
using CopraLogbook.Domain.Exceptions;
using CopraLogbook.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace CopraLogbook.Infrastructure.Services;

public class PaymentService : IPaymentService
{
    private readonly AppDbContext _db;

    public PaymentService(AppDbContext db) => _db = db;

    public async Task<PagedResponse<PaymentResponse>> GetByCreditIdAsync(Guid creditId, PagedRequest request)
    {
        var query = _db.Payments.Where(p => p.CreditId == creditId);

        var total = await query.CountAsync();
        var items = await query
            .OrderByDescending(p => p.PaymentDate)
            .Skip((request.Page - 1) * request.PageSize)
            .Take(request.PageSize)
            .Select(p => new PaymentResponse(p.Id, p.CreditId, p.PaymentDate, p.AmountPaid, p.BalanceRemaining, p.CreatedAt))
            .ToListAsync();

        return new PagedResponse<PaymentResponse>(items, total, request.Page, request.PageSize);
    }

    public async Task<PaymentResponse> RecordPaymentAsync(CreatePaymentRequest request, Guid userId)
    {
        var credit = await _db.Credits
            .Include(c => c.Payments)
            .FirstOrDefaultAsync(c => c.Id == request.CreditId)
            ?? throw new EntityNotFoundException("Credit", request.CreditId);

        if (credit.Status == CreditStatus.Paid)
            throw new BusinessRuleException("This credit has already been fully paid.");

        // Recompute interest dynamically based on months elapsed
        credit.ComputeInterest(DateTime.UtcNow);

        // Calculate current balance with dynamically computed interest
        var totalPaid = credit.Payments.Sum(p => p.AmountPaid);
        var currentBalance = credit.TotalWithInterest - totalPaid;

        if (request.AmountPaid > currentBalance)
            throw new BusinessRuleException(
                $"Payment amount (₱{request.AmountPaid:N2}) exceeds the remaining balance (₱{currentBalance:N2}).");

        var balanceRemaining = currentBalance - request.AmountPaid;

        var payment = new Payment
        {
            CreditId = request.CreditId,
            PaymentDate = request.PaymentDate,
            AmountPaid = request.AmountPaid,
            BalanceRemaining = Math.Round(balanceRemaining, 2),
            CreatedBy = userId
        };

        _db.Payments.Add(payment);

        // Update credit status
        if (balanceRemaining <= 0)
            credit.Status = CreditStatus.Paid;
        else
            credit.Status = CreditStatus.Partial;

        await _db.SaveChangesAsync();

        return new PaymentResponse(payment.Id, payment.CreditId, payment.PaymentDate,
            payment.AmountPaid, payment.BalanceRemaining, payment.CreatedAt);
    }
}
