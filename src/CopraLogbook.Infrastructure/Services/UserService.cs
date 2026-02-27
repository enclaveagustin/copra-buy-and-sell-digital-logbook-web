using CopraLogbook.Application.DTOs;
using CopraLogbook.Application.Interfaces;
using CopraLogbook.Domain.Entities;
using CopraLogbook.Domain.Enums;
using CopraLogbook.Domain.Exceptions;
using CopraLogbook.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace CopraLogbook.Infrastructure.Services;

public class UserService : IUserService
{
    private readonly AppDbContext _db;

    public UserService(AppDbContext db) => _db = db;

    public async Task<PagedResponse<UserResponse>> GetAllAsync(PagedRequest request)
    {
        var query = _db.Users.AsQueryable();

        if (!string.IsNullOrWhiteSpace(request.Search))
            query = query.Where(u => u.FullName.Contains(request.Search) || u.Username.Contains(request.Search));

        var total = await query.CountAsync();
        var items = await query
            .OrderBy(u => u.FullName)
            .Skip((request.Page - 1) * request.PageSize)
            .Take(request.PageSize)
            .Select(u => new UserResponse(u.Id, u.Username, u.FullName, u.Role.ToString(), u.IsLocked, u.CreatedAt, u.ProfilePicturePath))
            .ToListAsync();

        return new PagedResponse<UserResponse>(items, total, request.Page, request.PageSize);
    }

    public async Task<UserResponse> GetByIdAsync(Guid id)
    {
        var user = await _db.Users.FindAsync(id)
            ?? throw new EntityNotFoundException("User", id);
        return new UserResponse(user.Id, user.Username, user.FullName, user.Role.ToString(), user.IsLocked, user.CreatedAt, user.ProfilePicturePath);
    }

    public async Task<UserResponse> CreateAsync(CreateUserRequest request)
    {
        if (await _db.Users.AnyAsync(u => u.Username == request.Username))
            throw new BusinessRuleException($"Username '{request.Username}' is already taken.");

        var user = new User
        {
            Username = request.Username,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password, workFactor: 12),
            FullName = request.FullName,
            Role = Enum.Parse<UserRole>(request.Role)
        };

        _db.Users.Add(user);
        await _db.SaveChangesAsync();

        return new UserResponse(user.Id, user.Username, user.FullName, user.Role.ToString(), user.IsLocked, user.CreatedAt, user.ProfilePicturePath);
    }

    public async Task<UserResponse> UpdateAsync(Guid id, UpdateUserRequest request)
    {
        var user = await _db.Users.FindAsync(id)
            ?? throw new EntityNotFoundException("User", id);

        user.FullName = request.FullName;
        user.Role = Enum.Parse<UserRole>(request.Role);

        if (!string.IsNullOrWhiteSpace(request.Password))
            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password, workFactor: 12);

        await _db.SaveChangesAsync();
        return new UserResponse(user.Id, user.Username, user.FullName, user.Role.ToString(), user.IsLocked, user.CreatedAt, user.ProfilePicturePath);
    }

    public async Task DeleteAsync(Guid id)
    {
        var user = await _db.Users.FindAsync(id)
            ?? throw new EntityNotFoundException("User", id);
        _db.Users.Remove(user); // Soft-deleted by interceptor
        await _db.SaveChangesAsync();
    }

    public async Task ToggleLockAsync(Guid id)
    {
        var user = await _db.Users.FindAsync(id)
            ?? throw new EntityNotFoundException("User", id);
        user.IsLocked = !user.IsLocked;
        user.LockoutEnd = user.IsLocked ? DateTime.UtcNow.AddYears(100) : null;
        user.FailedLoginAttempts = 0;
        await _db.SaveChangesAsync();
    }

    public async Task<UserResponse> UploadProfilePictureAsync(Guid id, string filePath)
    {
        var user = await _db.Users.FindAsync(id)
            ?? throw new EntityNotFoundException("User", id);
        user.ProfilePicturePath = filePath;
        await _db.SaveChangesAsync();
        return new UserResponse(user.Id, user.Username, user.FullName, user.Role.ToString(), user.IsLocked, user.CreatedAt, user.ProfilePicturePath);
    }
}
