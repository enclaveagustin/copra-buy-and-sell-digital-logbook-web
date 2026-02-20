using CopraLogbook.Application.DTOs;

namespace CopraLogbook.Application.Interfaces;

public interface IAuthService
{
    Task<(LoginResponse Response, string RefreshToken)> LoginAsync(LoginRequest request);
    Task<RefreshResponse> RefreshTokenAsync(string refreshToken);
    Task RevokeRefreshTokenAsync(string refreshToken);
}
