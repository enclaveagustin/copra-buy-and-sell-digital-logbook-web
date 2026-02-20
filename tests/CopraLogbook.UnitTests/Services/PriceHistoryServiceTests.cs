using CopraLogbook.Application.DTOs;
using CopraLogbook.Domain.Entities;
using CopraLogbook.Infrastructure.Data;
using CopraLogbook.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;

namespace CopraLogbook.UnitTests.Services;

public class PriceHistoryServiceTests : IDisposable
{
    private readonly AppDbContext _db;
    private readonly PriceHistoryService _service;

    public PriceHistoryServiceTests()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        _db = new AppDbContext(options);
        _service = new PriceHistoryService(_db);
    }

    [Fact]
    public async Task SetPriceAsync_ShouldCreateNewPrice()
    {
        var result = await _service.SetPriceAsync(
            new SetPriceRequest(new DateTime(2026, 1, 1), 25.50m, "Initial"), Guid.NewGuid());

        Assert.Equal(25.50m, result.PricePerKg);
        Assert.Equal("Initial", result.Notes);
    }

    [Fact]
    public async Task SetPriceAsync_SameDateShouldUpdate()
    {
        var userId = Guid.NewGuid();
        await _service.SetPriceAsync(new SetPriceRequest(new DateTime(2026, 1, 1), 25m, null), userId);
        var result = await _service.SetPriceAsync(new SetPriceRequest(new DateTime(2026, 1, 1), 30m, "Updated"), userId);

        Assert.Equal(30m, result.PricePerKg);
        Assert.Equal(1, await _db.PriceHistories.CountAsync());
    }

    [Fact]
    public async Task GetCurrentPriceAsync_ShouldReturnLatest()
    {
        var userId = Guid.NewGuid();
        await _service.SetPriceAsync(new SetPriceRequest(new DateTime(2026, 1, 1), 20m, null), userId);
        await _service.SetPriceAsync(new SetPriceRequest(new DateTime(2026, 2, 1), 30m, null), userId);

        var current = await _service.GetCurrentPriceAsync();

        Assert.NotNull(current);
        Assert.Equal(30m, current!.PricePerKg);
    }

    [Fact]
    public async Task GetCurrentPriceAsync_Empty_ShouldReturnNull()
    {
        var current = await _service.GetCurrentPriceAsync();
        Assert.Null(current);
    }

    [Fact]
    public async Task GetAllAsync_ShouldReturnPaged()
    {
        var userId = Guid.NewGuid();
        for (var i = 1; i <= 5; i++)
            await _service.SetPriceAsync(new SetPriceRequest(new DateTime(2026, i, 1), 20 + i, null), userId);

        var result = await _service.GetAllAsync(new PagedRequest(1, 3));

        Assert.Equal(5, result.TotalCount);
        Assert.Equal(3, result.Items.Count);
    }

    public void Dispose()
    {
        _db.Dispose();
        GC.SuppressFinalize(this);
    }
}
