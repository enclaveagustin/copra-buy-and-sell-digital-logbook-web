using CopraLogbook.Application.DTOs;
using CopraLogbook.Domain.Entities;
using CopraLogbook.Domain.Enums;
using CopraLogbook.Domain.Exceptions;
using CopraLogbook.Infrastructure.Data;
using CopraLogbook.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;

namespace CopraLogbook.UnitTests.Services;

public class PaymentServiceTests : IDisposable
{
    private readonly AppDbContext _db;
    private readonly PaymentService _service;

    public PaymentServiceTests()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        _db = new AppDbContext(options);
        _service = new PaymentService(_db);
    }

    private async Task<Credit> SeedCredit(decimal borrowed = 1000m)
    {
        var seller = new Seller { FullName = "Test Seller" };
        _db.Sellers.Add(seller);

        var transaction = new Transaction
        {
            SellerId = seller.Id,
            Date = DateTime.UtcNow,
            WeightKg = 100,
            PricePerKg = 50,
            TotalAmount = 5000
        };
        _db.Transactions.Add(transaction);

        var credit = new Credit
        {
            TransactionId = transaction.Id,
            SellerId = seller.Id,
            AmountBorrowed = borrowed,
            DateIssued = DateTime.UtcNow.AddMonths(-2), // 2 months ago → 10% interest
        };
        credit.ComputeInterest(DateTime.UtcNow);
        _db.Credits.Add(credit);

        await _db.SaveChangesAsync();
        return credit;
    }

    [Fact]
    public async Task RecordPayment_ShouldReduceBalance()
    {
        var credit = await SeedCredit(1000m);
        // Total with interest = 1100

        var result = await _service.RecordPaymentAsync(
            new CreatePaymentRequest(credit.Id, DateTime.UtcNow, 500m), Guid.NewGuid());

        Assert.Equal(500m, result.AmountPaid);
        Assert.Equal(600m, result.BalanceRemaining);
    }

    [Fact]
    public async Task RecordPayment_PartialPayment_ShouldSetStatusPartial()
    {
        var credit = await SeedCredit(1000m);

        await _service.RecordPaymentAsync(
            new CreatePaymentRequest(credit.Id, DateTime.UtcNow, 200m), Guid.NewGuid());

        var updated = await _db.Credits.FindAsync(credit.Id);
        Assert.Equal(CreditStatus.Partial, updated!.Status);
    }

    [Fact]
    public async Task RecordPayment_FullPayment_ShouldSetStatusPaid()
    {
        var credit = await SeedCredit(1000m);

        // Pay full amount with interest (1100)
        await _service.RecordPaymentAsync(
            new CreatePaymentRequest(credit.Id, DateTime.UtcNow, 1100m), Guid.NewGuid());

        var updated = await _db.Credits.FindAsync(credit.Id);
        Assert.Equal(CreditStatus.Paid, updated!.Status);
    }

    [Fact]
    public async Task RecordPayment_MultiplePayments_ShouldTrackBalance()
    {
        var credit = await SeedCredit(1000m);
        // Total due = 1100

        await _service.RecordPaymentAsync(
            new CreatePaymentRequest(credit.Id, DateTime.UtcNow, 300m), Guid.NewGuid());
        var result = await _service.RecordPaymentAsync(
            new CreatePaymentRequest(credit.Id, DateTime.UtcNow, 400m), Guid.NewGuid());

        Assert.Equal(400m, result.BalanceRemaining); // 1100 - 300 - 400 = 400
    }

    [Fact]
    public async Task RecordPayment_ExceedsBalance_ShouldThrow()
    {
        var credit = await SeedCredit(1000m);
        // Total due = 1100

        await Assert.ThrowsAsync<BusinessRuleException>(
            () => _service.RecordPaymentAsync(
                new CreatePaymentRequest(credit.Id, DateTime.UtcNow, 2000m), Guid.NewGuid()));
    }

    [Fact]
    public async Task RecordPayment_AlreadyPaid_ShouldThrow()
    {
        var credit = await SeedCredit(1000m);

        await _service.RecordPaymentAsync(
            new CreatePaymentRequest(credit.Id, DateTime.UtcNow, 1100m), Guid.NewGuid());

        await Assert.ThrowsAsync<BusinessRuleException>(
            () => _service.RecordPaymentAsync(
                new CreatePaymentRequest(credit.Id, DateTime.UtcNow, 100m), Guid.NewGuid()));
    }

    [Fact]
    public async Task RecordPayment_InvalidCredit_ShouldThrow()
    {
        await Assert.ThrowsAsync<EntityNotFoundException>(
            () => _service.RecordPaymentAsync(
                new CreatePaymentRequest(Guid.NewGuid(), DateTime.UtcNow, 100m), Guid.NewGuid()));
    }

    [Fact]
    public async Task GetByCreditId_ShouldReturnPayments()
    {
        var credit = await SeedCredit(1000m);
        await _service.RecordPaymentAsync(
            new CreatePaymentRequest(credit.Id, DateTime.UtcNow, 200m), Guid.NewGuid());
        await _service.RecordPaymentAsync(
            new CreatePaymentRequest(credit.Id, DateTime.UtcNow, 300m), Guid.NewGuid());

        var result = await _service.GetByCreditIdAsync(credit.Id, new PagedRequest());

        Assert.Equal(2, result.TotalCount);
    }

    public void Dispose()
    {
        _db.Dispose();
        GC.SuppressFinalize(this);
    }
}
