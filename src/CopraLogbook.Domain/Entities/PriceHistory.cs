namespace CopraLogbook.Domain.Entities;

public class PriceHistory : BaseEntity
{
    public DateTime EffectiveDate { get; set; }
    public decimal PricePerKg { get; set; }
    public string? Notes { get; set; }
    public Guid SetBy { get; set; }

    // Navigation
    public User? SetByUser { get; set; }
}
