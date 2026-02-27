using CopraLogbook.Application.DTOs;
using CopraLogbook.Domain.Entities;
using CopraLogbook.Domain.Enums;
using CopraLogbook.Domain.Exceptions;
using CopraLogbook.Infrastructure.Data;
using CopraLogbook.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;

namespace CopraLogbook.UnitTests.Services;

public class CreditServiceTests : IDisposable
{
    private readonly AppDbContext _db;
    private readonly CreditService _service;

    public CreditServiceTests()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        _db = new AppDbContext(options);
        _service = new CreditService(_db);
    }

    private async Task<Transaction> SeedTransaction(decimal totalAmount = 5000m)
    {
        var seller = new Seller { FullName = "Test Seller" };
        _db.Sellers.Add(seller);

        var transaction = new Transaction
        {
            SellerId = seller.Id,
            Seller = seller,
            Date = DateTime.UtcNow,
            WeightKg = 100m,
            PricePerKg = totalAmount / 100m,
            TotalAmount = totalAmount,
        };
        _db.Transactions.Add(transaction);
        await _db.SaveChangesAsync();
        return transaction;
    }

    // Helper to create CreateCreditRequest with the new signature
    private static CreateCreditRequest MakeCreditRequest(Transaction tx, decimal amount, string? remarks = null, DateTime? dateIssued = null)
    {
        return new CreateCreditRequest(tx.SellerId, tx.Id, dateIssued ?? DateTime.UtcNow, amount, remarks, false);
    }

    [Fact]
    public async Task CreateAsync_GracePeriod_ShouldComputeZeroInterest()
    {
        var transaction = await SeedTransaction();
        var result = await _service.CreateAsync(
            MakeCreditRequest(transaction, 1000m, "Test"), Guid.NewGuid());

        Assert.Equal(1000m, result.AmountBorrowed);
        Assert.Equal(0m, result.InterestRate);
        Assert.Equal(0m, result.InterestAmount);
        Assert.Equal(1000m, result.TotalWithInterest);
        Assert.Equal("Unpaid", result.Status);
        Assert.Equal(1000m, result.BalanceRemaining);
    }

    [Fact]
    public async Task CreateAsync_ShouldCompute10PercentInterest()
    {
        var transaction = await SeedTransaction();
        var result = await _service.CreateAsync(
            MakeCreditRequest(transaction, 1000m, "Test", DateTime.UtcNow.AddMonths(-2)), Guid.NewGuid());

        Assert.Equal(1000m, result.AmountBorrowed);
        Assert.Equal(0.10m, result.InterestRate);
        Assert.Equal(100m, result.InterestAmount);
        Assert.Equal(1100m, result.TotalWithInterest);
        Assert.Equal("Unpaid", result.Status);
        Assert.Equal(1100m, result.BalanceRemaining);
    }

    [Fact]
    public async Task CreateAsync_ExceedsTotal_ShouldThrow()
    {
        var transaction = await SeedTransaction(1000m);

        await Assert.ThrowsAsync<BusinessRuleException>(
            () => _service.CreateAsync(MakeCreditRequest(transaction, 2000m), Guid.NewGuid()));
    }

    [Fact]
    public async Task CreateAsync_DuplicateCredit_ShouldThrow()
    {
        var transaction = await SeedTransaction();
        await _service.CreateAsync(MakeCreditRequest(transaction, 500m), Guid.NewGuid());

        await Assert.ThrowsAsync<BusinessRuleException>(
            () => _service.CreateAsync(MakeCreditRequest(transaction, 500m), Guid.NewGuid()));
    }

    [Fact]
    public async Task CreateAsync_InvalidTransaction_ShouldThrow()
    {
        // Seed a seller for invalid transaction test
        var seller = new Seller { FullName = "Orphan Seller" };
        _db.Sellers.Add(seller);
        await _db.SaveChangesAsync();

        await Assert.ThrowsAsync<EntityNotFoundException>(
            () => _service.CreateAsync(new CreateCreditRequest(seller.Id, Guid.NewGuid(), DateTime.UtcNow, 500m, null, false), Guid.NewGuid()));
    }

    [Fact]
    public async Task GetAllAsync_ShouldReturnCreditsWithPaymentInfo()
    {
        var transaction = await SeedTransaction();
        await _service.CreateAsync(MakeCreditRequest(transaction, 1000m, "Test"), Guid.NewGuid());

        var result = await _service.GetAllAsync(new PagedRequest());

        Assert.Single(result.Items);
        Assert.Equal(1000m, result.Items[0].AmountBorrowed);
        Assert.Equal(0m, result.Items[0].TotalPaid);
    }

    [Fact]
    public async Task GetAllAsync_FilterByStatus_ShouldWork()
    {
        var t1 = await SeedTransaction();
        await _service.CreateAsync(MakeCreditRequest(t1, 1000m), Guid.NewGuid());

        var result = await _service.GetAllAsync(new PagedRequest(), status: "Unpaid");
        Assert.Single(result.Items);

        var emptyResult = await _service.GetAllAsync(new PagedRequest(), status: "Paid");
        Assert.Empty(emptyResult.Items);
    }

    public void Dispose()
    {
        _db.Dispose();
        GC.SuppressFinalize(this);
    }
}
