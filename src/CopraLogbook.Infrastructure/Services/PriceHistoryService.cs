using CopraLogbook.Application.DTOs;
using CopraLogbook.Application.Interfaces;
using CopraLogbook.Domain.Entities;
using CopraLogbook.Domain.Exceptions;
using CopraLogbook.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace CopraLogbook.Infrastructure.Services;

public class PriceHistoryService : IPriceHistoryService
{
    private readonly AppDbContext _db;

    public PriceHistoryService(AppDbContext db) => _db = db;

    public async Task<PagedResponse<PriceHistoryResponse>> GetAllAsync(PagedRequest request)
    {
        var query = _db.PriceHistories.AsQueryable();

        var total = await query.CountAsync();
        var items = await query
            .OrderByDescending(p => p.EffectiveDate)
            .Skip((request.Page - 1) * request.PageSize)
            .Take(request.PageSize)
            .Select(p => new PriceHistoryResponse(p.Id, p.EffectiveDate, p.PricePerKg, p.Notes, p.CreatedAt))
            .ToListAsync();

        return new PagedResponse<PriceHistoryResponse>(items, total, request.Page, request.PageSize);
    }

    public async Task<PriceHistoryResponse?> GetCurrentPriceAsync()
    {
        var latest = await _db.PriceHistories
            .OrderByDescending(p => p.EffectiveDate)
            .FirstOrDefaultAsync();

        if (latest is null) return null;
        return new PriceHistoryResponse(latest.Id, latest.EffectiveDate, latest.PricePerKg, latest.Notes, latest.CreatedAt);
    }

    public async Task<PriceHistoryResponse> SetPriceAsync(SetPriceRequest request, Guid userId)
    {
        // Check if a price already exists for this date
        var existing = await _db.PriceHistories
            .FirstOrDefaultAsync(p => p.EffectiveDate.Date == request.EffectiveDate.Date);

        if (existing is not null)
        {
            existing.PricePerKg = request.PricePerKg;
            existing.Notes = request.Notes;
            await _db.SaveChangesAsync();
            return new PriceHistoryResponse(existing.Id, existing.EffectiveDate, existing.PricePerKg, existing.Notes, existing.CreatedAt);
        }

        var price = new PriceHistory
        {
            EffectiveDate = request.EffectiveDate.Date,
            PricePerKg = request.PricePerKg,
            Notes = request.Notes,
            SetBy = userId
        };

        _db.PriceHistories.Add(price);
        await _db.SaveChangesAsync();

        return new PriceHistoryResponse(price.Id, price.EffectiveDate, price.PricePerKg, price.Notes, price.CreatedAt);
    }
}
