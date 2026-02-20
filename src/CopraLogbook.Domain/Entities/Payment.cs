namespace CopraLogbook.Domain.Entities;

public class Payment : BaseEntity
{
    public Guid CreditId { get; set; }
    public DateTime PaymentDate { get; set; }
    public decimal AmountPaid { get; set; }
    public decimal BalanceRemaining { get; set; }

    // Navigation
    public Credit? Credit { get; set; }
    public User? CreatedByUser { get; set; }
}
