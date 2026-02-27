using CopraLogbook.Domain.Enums;

namespace CopraLogbook.Domain.Entities;

public class Seller : BaseEntity
{
    public string FullName { get; set; } = string.Empty;
    public string? Address { get; set; }
    public string? ContactNumber { get; set; }
    public SellerType Type { get; set; } = SellerType.Seller;
    public string? LogbookPageNumber { get; set; }
    public string? AreaName { get; set; }
    public string? SignaturePath { get; set; }

    /// <summary>
    /// For Koprasero member hierarchy: points to the parent Koprasero seller.
    /// </summary>
    public Guid? ParentSellerId { get; set; }

    // Navigation
    public Seller? ParentSeller { get; set; }
    public ICollection<Seller> Members { get; set; } = new List<Seller>();
    public User? CreatedByUser { get; set; }
    public ICollection<Transaction> Transactions { get; set; } = new List<Transaction>();
    public ICollection<Credit> Credits { get; set; } = new List<Credit>();
}
