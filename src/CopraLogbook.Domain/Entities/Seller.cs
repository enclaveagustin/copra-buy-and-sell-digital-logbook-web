namespace CopraLogbook.Domain.Entities;

public class Seller : BaseEntity
{
    public string FullName { get; set; } = string.Empty;
    public string? Address { get; set; }
    public string? ContactNumber { get; set; }

    // Navigation
    public User? CreatedByUser { get; set; }
    public ICollection<Transaction> Transactions { get; set; } = new List<Transaction>();
}
