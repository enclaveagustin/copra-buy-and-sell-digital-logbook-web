using CopraLogbook.Application.DTOs;

namespace CopraLogbook.Application.Interfaces;

public interface ICreditService
{
    Task<PagedResponse<CreditResponse>> GetAllAsync(PagedRequest request, string? status = null);
    Task<CreditResponse> GetByIdAsync(Guid id);
    Task<CreditResponse> CreateAsync(CreateCreditRequest request, Guid userId);
}
