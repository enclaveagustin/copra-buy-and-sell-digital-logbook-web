using CopraLogbook.Domain.Entities;
using CopraLogbook.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace CopraLogbook.Infrastructure.Data;

public static class DbSeeder
{
    public static async Task SeedAsync(AppDbContext db)
    {
        // Seed default admin user if no users exist
        if (!await db.Users.AnyAsync())
        {
            var admin = new User
            {
                Id = Guid.Parse("00000000-0000-0000-0000-000000000001"),
                Username = "admin",
                PasswordHash = BCrypt.Net.BCrypt.HashPassword("Admin@123", workFactor: 12),
                FullName = "System Administrator",
                Role = UserRole.Admin
            };

            db.Users.Add(admin);
            await db.SaveChangesAsync();
        }
    }
}
