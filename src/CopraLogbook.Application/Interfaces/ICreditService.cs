using CopraLogbook.Application.DTOs;

namespace CopraLogbook.Application.Interfaces;

public interface ICreditService
{
    Task<PagedResponse<CreditResponse>> GetAllAsync(PagedRequest request, string? status = null, bool? isFinancing = null);
    Task<PagedResponse<CreditResponse>> GetBySellerAsync(Guid sellerId, PagedRequest request);
    Task<CreditResponse> GetByIdAsync(Guid id);
    Task<CreditResponse> CreateAsync(CreateCreditRequest request, Guid userId);
    Task<CreditResponse> CreateFinancingAsync(CreateFinancingRequest request, Guid userId);
    Task<CreditResponse> UpdateAsync(Guid id, UpdateCreditRequest request);
    Task DeleteAsync(Guid id);
    Task<CreditResponse> ConsolidateAsync(ConsolidateCreditsRequest request, Guid userId);
}
