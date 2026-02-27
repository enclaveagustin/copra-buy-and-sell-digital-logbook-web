using CopraLogbook.Domain.Enums;

namespace CopraLogbook.Domain.Entities;

public class User : BaseEntity
{
    public string Username { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public UserRole Role { get; set; } = UserRole.Cashier;
    public bool IsLocked { get; set; } = false;
    public DateTime? LockoutEnd { get; set; }
    public int FailedLoginAttempts { get; set; } = 0;
    public string? ProfilePicturePath { get; set; }

    // Navigation
    public ICollection<Seller> CreatedSellers { get; set; } = new List<Seller>();
    public ICollection<Transaction> CreatedTransactions { get; set; } = new List<Transaction>();
    public ICollection<Credit> CreatedCredits { get; set; } = new List<Credit>();
    public ICollection<Payment> CreatedPayments { get; set; } = new List<Payment>();
    public ICollection<PriceHistory> SetPrices { get; set; } = new List<PriceHistory>();
}
