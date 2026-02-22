using CopraLogbook.Domain.Enums;

namespace CopraLogbook.Domain.Entities;

public class Credit : BaseEntity
{
    public Guid SellerId { get; set; }
    public Guid? TransactionId { get; set; }  // Nullable - financing loans don't require a transaction
    public DateTime DateIssued { get; set; }
    public decimal AmountBorrowed { get; set; }
    public decimal InterestRate { get; set; } = 0.10m;
    public decimal InterestAmount { get; set; }
    public decimal TotalWithInterest { get; set; }
    public CreditStatus Status { get; set; } = CreditStatus.Unpaid;
    public string? Remarks { get; set; }
    public bool IsFinancing { get; set; }  // True if standalone loan (not from transaction)

    // Navigation
    public Seller? Seller { get; set; }
    public Transaction? Transaction { get; set; }
    public User? CreatedByUser { get; set; }
    public ICollection<Payment> Payments { get; set; } = new List<Payment>();

    /// <summary>
    /// Computes interest fields based on AmountBorrowed.
    /// Call this when creating a new credit.
    /// </summary>
    public void ComputeInterest()
    {
        InterestRate = 0.10m;
        InterestAmount = Math.Round(AmountBorrowed * InterestRate, 2);
        TotalWithInterest = AmountBorrowed + InterestAmount;
    }
}
