using CopraLogbook.Application.DTOs;

namespace CopraLogbook.Application.Interfaces;

public interface ISellerService
{
    Task<PagedResponse<SellerResponse>> GetAllAsync(PagedRequest request);
    Task<SellerResponse> GetByIdAsync(Guid id);
    Task<SellerResponse> CreateAsync(CreateSellerRequest request, Guid userId);
    Task<SellerResponse> UpdateAsync(Guid id, UpdateSellerRequest request);
    Task DeleteAsync(Guid id);
}
