using CopraLogbook.Application.DTOs;
using CopraLogbook.Application.Interfaces;
using CopraLogbook.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace CopraLogbook.Infrastructure.Services;

public class InventoryService : IInventoryService
{
    private readonly AppDbContext _db;

    public InventoryService(AppDbContext db) => _db = db;

    public async Task<IReadOnlyList<InventorySummaryResponse>> GetSummaryAsync(string period, DateTime date)
    {
        var (startDate, endDate, groupByFunc) = period.ToLowerInvariant() switch
        {
            "daily" => GetDailyRange(date),
            "weekly" => GetWeeklyRange(date),
            "monthly" => GetMonthlyRange(date),
            _ => throw new ArgumentException($"Invalid period: '{period}'. Use 'daily', 'weekly', or 'monthly'.")
        };

        var transactions = await _db.Transactions
            .Where(t => t.Date >= startDate && t.Date <= endDate)
            .ToListAsync();

        var grouped = transactions
            .GroupBy(groupByFunc)
            .Select(g => new InventorySummaryResponse(
                g.Key,
                g.Sum(t => t.WeightKg),
                g.Sum(t => t.TotalAmount),
                g.Count()))
            .OrderBy(r => r.Date)
            .ToList();

        return grouped;
    }

    private static (DateTime start, DateTime end, Func<Domain.Entities.Transaction, DateTime> groupBy) GetDailyRange(DateTime date)
    {
        // Return data for the entire month, grouped by day
        var start = new DateTime(date.Year, date.Month, 1);
        var end = start.AddMonths(1).AddDays(-1);
        return (start, end, t => t.Date.Date);
    }

    private static (DateTime start, DateTime end, Func<Domain.Entities.Transaction, DateTime> groupBy) GetWeeklyRange(DateTime date)
    {
        // Return data for 12 weeks, grouped by week start (Monday)
        var start = date.AddDays(-((int)date.DayOfWeek == 0 ? 6 : (int)date.DayOfWeek - 1)).AddDays(-77);
        var end = date;
        return (start, end, t =>
        {
            var diff = (int)t.Date.DayOfWeek == 0 ? 6 : (int)t.Date.DayOfWeek - 1;
            return t.Date.Date.AddDays(-diff);
        });
    }

    private static (DateTime start, DateTime end, Func<Domain.Entities.Transaction, DateTime> groupBy) GetMonthlyRange(DateTime date)
    {
        // Return data for the last 12 months, grouped by month
        var start = new DateTime(date.Year, date.Month, 1).AddMonths(-11);
        var end = new DateTime(date.Year, date.Month, 1).AddMonths(1).AddDays(-1);
        return (start, end, t => new DateTime(t.Date.Year, t.Date.Month, 1));
    }
}
