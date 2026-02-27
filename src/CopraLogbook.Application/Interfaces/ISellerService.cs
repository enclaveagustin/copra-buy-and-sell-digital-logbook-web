using CopraLogbook.Application.DTOs;

namespace CopraLogbook.Application.Interfaces;

public interface ISellerService
{
    Task<PagedResponse<SellerResponse>> GetAllAsync(PagedRequest request, string? type = null);
    Task<SellerResponse> GetByIdAsync(Guid id);
    Task<SellerProfileResponse> GetProfileAsync(Guid id);
    Task<SellerResponse> CreateAsync(CreateSellerRequest request, Guid userId);
    Task<SellerResponse> UpdateAsync(Guid id, UpdateSellerRequest request);
    Task DeleteAsync(Guid id);
    Task<IReadOnlyList<SellerResponse>> CheckDuplicateNameAsync(string fullName, Guid? excludeId = null);
    Task<SellerResponse> TransferMemberAsync(TransferMemberRequest request);
    Task<SellerResponse> UploadSignatureAsync(Guid id, string filePath);
}
