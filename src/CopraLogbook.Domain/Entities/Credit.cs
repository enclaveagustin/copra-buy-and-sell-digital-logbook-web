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
    /// Computes interest based on months elapsed since DateIssued.
    /// Grace period: No interest within the first month.
    /// Months 2-8: 10% flat of AmountBorrowed.
    /// Beyond 8 months: 20% flat of AmountBorrowed.
    /// </summary>
    public void ComputeInterest(DateTime? asOfDate = null)
    {
        var referenceDate = asOfDate ?? DateTime.UtcNow;
        var monthsElapsed = GetMonthsElapsed(DateIssued, referenceDate);

        if (monthsElapsed <= 1)
        {
            // Grace period — no interest within 1 month
            InterestRate = 0m;
            InterestAmount = 0m;
        }
        else if (monthsElapsed > 8)
        {
            InterestRate = 0.20m;
            InterestAmount = Math.Round(AmountBorrowed * 0.20m, 2);
        }
        else
        {
            InterestRate = 0.10m;
            InterestAmount = Math.Round(AmountBorrowed * 0.10m, 2);
        }

        TotalWithInterest = AmountBorrowed + InterestAmount;
    }

    /// <summary>
    /// Returns the number of whole months between two dates.
    /// </summary>
    public static int GetMonthsElapsed(DateTime startDate, DateTime endDate)
    {
        if (endDate < startDate) return 0;
        return ((endDate.Year - startDate.Year) * 12) + endDate.Month - startDate.Month;
    }
}
