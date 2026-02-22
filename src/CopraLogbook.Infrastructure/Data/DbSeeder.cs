using CopraLogbook.Domain.Entities;
using CopraLogbook.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace CopraLogbook.Infrastructure.Data;

public static class DbSeeder
{
    public static async Task SeedAsync(AppDbContext db)
    {
        // Seed default users if no users exist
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

            var cashier = new User
            {
                Id = Guid.Parse("00000000-0000-0000-0000-000000000002"),
                Username = "cashier",
                PasswordHash = BCrypt.Net.BCrypt.HashPassword("Cashier@123", workFactor: 12),
                FullName = "Default Cashier",
                Role = UserRole.Cashier
            };

            db.Users.AddRange(admin, cashier);
            await db.SaveChangesAsync();
        }

        // Seed initial price if no price history exists
        if (!await db.PriceHistories.AnyAsync())
        {
            var initialPrice = new PriceHistory
            {
                Id = Guid.NewGuid(),
                PricePerKg = 25.50m,
                EffectiveDate = DateTime.UtcNow.Date,
                Notes = "Initial copra price",
                SetBy = Guid.Parse("00000000-0000-0000-0000-000000000001")
            };

            db.PriceHistories.Add(initialPrice);
            await db.SaveChangesAsync();
        }

        // Seed sample sellers if none exist
        if (!await db.Sellers.AnyAsync())
        {
            var sellers = new List<Seller>
            {
                new() { Id = Guid.NewGuid(), FullName = "Juan Dela Cruz", Address = "Barangay 1, Municipality", ContactNumber = "09171234567" },
                new() { Id = Guid.NewGuid(), FullName = "Maria Santos", Address = "Barangay 2, Municipality", ContactNumber = "09181234567" },
                new() { Id = Guid.NewGuid(), FullName = "Pedro Garcia", Address = "Barangay 3, Municipality", ContactNumber = "09191234567" },
                new() { Id = Guid.NewGuid(), FullName = "Ana Reyes", Address = "Barangay 4, Municipality", ContactNumber = "09201234567" },
                new() { Id = Guid.NewGuid(), FullName = "Jose Rizal", Address = "Barangay 5, Municipality", ContactNumber = "09211234567" }
            };

            db.Sellers.AddRange(sellers);
            await db.SaveChangesAsync();
        }
    }
}
