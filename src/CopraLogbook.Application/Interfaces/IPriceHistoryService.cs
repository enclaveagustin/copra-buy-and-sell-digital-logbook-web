using CopraLogbook.Application.DTOs;

namespace CopraLogbook.Application.Interfaces;

public interface IPriceHistoryService
{
    Task<PagedResponse<PriceHistoryResponse>> GetAllAsync(PagedRequest request);
    Task<PriceHistoryResponse?> GetCurrentPriceAsync();
    Task<PriceHistoryResponse> SetPriceAsync(SetPriceRequest request, Guid userId);
}
