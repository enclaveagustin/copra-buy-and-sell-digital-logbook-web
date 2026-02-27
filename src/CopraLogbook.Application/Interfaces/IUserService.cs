using CopraLogbook.Application.DTOs;

namespace CopraLogbook.Application.Interfaces;

public interface IUserService
{
    Task<PagedResponse<UserResponse>> GetAllAsync(PagedRequest request);
    Task<UserResponse> GetByIdAsync(Guid id);
    Task<UserResponse> CreateAsync(CreateUserRequest request);
    Task<UserResponse> UpdateAsync(Guid id, UpdateUserRequest request);
    Task DeleteAsync(Guid id);
    Task ToggleLockAsync(Guid id);
    Task<UserResponse> UploadProfilePictureAsync(Guid id, string filePath);
}
