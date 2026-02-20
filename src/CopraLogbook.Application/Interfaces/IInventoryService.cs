using CopraLogbook.Application.DTOs;

namespace CopraLogbook.Application.Interfaces;

public interface IInventoryService
{
    Task<IReadOnlyList<InventorySummaryResponse>> GetSummaryAsync(string period, DateTime date);
}
