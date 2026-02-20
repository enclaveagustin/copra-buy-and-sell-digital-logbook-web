using CopraLogbook.Domain.Entities;
using CopraLogbook.Infrastructure.Data;
using CopraLogbook.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;

namespace CopraLogbook.UnitTests.Services;

public class InventoryServiceTests : IDisposable
{
    private readonly AppDbContext _db;
    private readonly InventoryService _service;

    public InventoryServiceTests()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        _db = new AppDbContext(options);
        _service = new InventoryService(_db);
    }

    private async Task SeedTransactions()
    {
        var seller = new Seller { FullName = "Test Seller" };
        _db.Sellers.Add(seller);

        // 3 transactions on Jan 15
        for (var i = 0; i < 3; i++)
        {
            _db.Transactions.Add(new Transaction
            {
                SellerId = seller.Id,
                Date = new DateTime(2026, 1, 15),
                WeightKg = 100,
                PricePerKg = 25,
                TotalAmount = 2500
            });
        }

        // 2 transactions on Jan 20
        for (var i = 0; i < 2; i++)
        {
            _db.Transactions.Add(new Transaction
            {
                SellerId = seller.Id,
                Date = new DateTime(2026, 1, 20),
                WeightKg = 50,
                PricePerKg = 26,
                TotalAmount = 1300
            });
        }

        await _db.SaveChangesAsync();
    }

    [Fact]
    public async Task GetSummary_Daily_ShouldGroupByDay()
    {
        await SeedTransactions();

        var result = await _service.GetSummaryAsync("daily", new DateTime(2026, 1, 15));

        Assert.Equal(2, result.Count); // 2 distinct days in January
        var jan15 = result.First(r => r.Date == new DateTime(2026, 1, 15));
        Assert.Equal(300m, jan15.TotalWeightKg); // 3 × 100
        Assert.Equal(7500m, jan15.TotalAmount);  // 3 × 2500
        Assert.Equal(3, jan15.TransactionCount);
    }

    [Fact]
    public async Task GetSummary_Monthly_ShouldGroup()
    {
        await SeedTransactions();

        var result = await _service.GetSummaryAsync("monthly", new DateTime(2026, 1, 15));

        Assert.True(result.Count >= 1);
        var jan = result.First(r => r.Date.Month == 1 && r.Date.Year == 2026);
        Assert.Equal(5, jan.TransactionCount); // All 5 transactions are in January
    }

    [Fact]
    public async Task GetSummary_InvalidPeriod_ShouldThrow()
    {
        await Assert.ThrowsAsync<ArgumentException>(
            () => _service.GetSummaryAsync("yearly", DateTime.UtcNow));
    }

    [Fact]
    public async Task GetSummary_NoDatatransactions_ShouldReturnEmpty()
    {
        var result = await _service.GetSummaryAsync("daily", DateTime.UtcNow);

        Assert.Empty(result);
    }

    public void Dispose()
    {
        _db.Dispose();
        GC.SuppressFinalize(this);
    }
}
