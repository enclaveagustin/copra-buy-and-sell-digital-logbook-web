namespace CopraLogbook.Domain.Entities;

public class Transaction : BaseEntity
{
    public Guid SellerId { get; set; }
    public DateTime Date { get; set; }
    public decimal WeightKg { get; set; }       // Net weight (after tare deduction)
    public decimal PricePerKg { get; set; }
    public decimal TotalAmount { get; set; }
    public string? SignaturePath { get; set; }
    public bool HasCredit { get; set; } = false;
    public string? Notes { get; set; }

    // Sack weighing fields
    public int NumberOfSacks { get; set; }
    public decimal GrossWeightKg { get; set; }
    public decimal TareWeight { get; set; }
    public string? SackWeights { get; set; }     // JSON: [{"sacks":4,"weightKg":197}, ...]

    // Navigation
    public Seller? Seller { get; set; }
    public User? CreatedByUser { get; set; }
    public Credit? Credit { get; set; }
}
