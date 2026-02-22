namespace CopraLogbook.Domain.Entities;

public class Transaction : BaseEntity
{
    public Guid SellerId { get; set; }
    public DateTime Date { get; set; }
    public decimal WeightKg { get; set; }
    public decimal PricePerKg { get; set; }
    public decimal TotalAmount { get; set; }
    public string? SignaturePath { get; set; }
    public bool HasCredit { get; set; } = false;
    public string? Notes { get; set; }  // Optional notes/remarks for the transaction

    // Navigation
    public Seller? Seller { get; set; }
    public User? CreatedByUser { get; set; }
    public Credit? Credit { get; set; }
}
