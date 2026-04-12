namespace CopraLogbook.Application.DTOs;

// ──── Auth ────
public record LoginRequest(string Username, string Password);
public record LoginResponse(string AccessToken, string FullName, string Role);
public record RefreshResponse(string AccessToken);

// ──── User ────
public record CreateUserRequest(string Username, string Password, string FullName, string Role);
public record UpdateUserRequest(string FullName, string? Password, string Role);
public record UserResponse(Guid Id, string Username, string FullName, string Role, bool IsLocked, DateTime CreatedAt, string? ProfilePicturePath);

// ──── Seller ────
public record CreateSellerRequest(string FullName, string? Address, string? ContactNumber, string Type = "Seller", string? LogbookPageNumber = null, string? AreaName = null, Guid? ParentSellerId = null);
public record UpdateSellerRequest(string FullName, string? Address, string? ContactNumber, string Type, string? LogbookPageNumber, string? AreaName = null, Guid? ParentSellerId = null);
public record SellerResponse(Guid Id, string FullName, string? Address, string? ContactNumber, string Type, string? LogbookPageNumber, string? AreaName, Guid? ParentSellerId, string? ParentSellerName, string? SignaturePath, DateTime CreatedAt);
public record SellerMemberResponse(Guid Id, string FullName, string? Address, string? ContactNumber, string Type, string? LogbookPageNumber, string? AreaName, decimal OutstandingBalance, DateTime CreatedAt);
public record SellerProfileResponse(
    Guid Id, string FullName, string? Address, string? ContactNumber, string Type, string? LogbookPageNumber, string? AreaName,
    Guid? ParentSellerId, string? ParentSellerName, string? SignaturePath,
    DateTime CreatedAt,
    IReadOnlyList<TransactionResponse> Transactions,
    IReadOnlyList<CreditResponse> Credits,
    IReadOnlyList<SellerMemberResponse> Members,
    decimal TotalWeightSold, decimal TotalAmountEarned, decimal TotalBorrowed, decimal TotalPaid, decimal OutstandingBalance);
public record TransferMemberRequest(Guid MemberSellerId, Guid NewParentSellerId);

// ──── Transaction ────
public record SackEntry(int Sacks, decimal WeightKg);
public record CreateTransactionRequest(Guid SellerId, DateTime Date, List<SackEntry> SackEntries, bool HasCredit, decimal? CreditAmount, string? Notes = null);
public record UpdateTransactionRequest(DateTime Date, string? Notes);
public record TransactionResponse(
    Guid Id, Guid SellerId, string SellerName, DateTime Date,
    decimal WeightKg, decimal PricePerKg, decimal TotalAmount,
    int NumberOfSacks, decimal GrossWeightKg, decimal TareWeight, List<SackEntry>? SackEntries,
    bool HasCredit, string? SignaturePath, string? Notes, DateTime CreatedAt);

// ──── Credit ────
public record CreateCreditRequest(Guid SellerId, Guid? TransactionId, DateTime DateIssued, decimal AmountBorrowed, string? Remarks, bool IsFinancing = false);
public record CreateFinancingRequest(Guid SellerId, DateTime DateIssued, decimal AmountBorrowed, string? Remarks);  // Standalone loan
public record UpdateCreditRequest(DateTime DateIssued, decimal AmountBorrowed, string? Remarks);
public record ConsolidateCreditsRequest(List<Guid> CreditIds, string? Remarks);
public record CreditResponse(
    Guid Id, Guid SellerId, Guid? TransactionId, string SellerName,
    DateTime DateIssued, decimal AmountBorrowed, decimal InterestRate, decimal InterestAmount,
    decimal TotalWithInterest, string Status, string? Remarks, bool IsFinancing,
    decimal TotalPaid, decimal BalanceRemaining, DateTime CreatedAt,
    decimal Interest10Pct, decimal Interest20Pct, int MonthsElapsed);

// ──── Payment ────
public record CreatePaymentRequest(Guid CreditId, DateTime PaymentDate, decimal AmountPaid);
public record PaymentResponse(
    Guid Id, Guid CreditId, DateTime PaymentDate,
    decimal AmountPaid, decimal BalanceRemaining, DateTime CreatedAt);

// ──── PriceHistory ────
public record SetPriceRequest(DateTime EffectiveDate, decimal PricePerKg, string? Notes);
public record PriceHistoryResponse(Guid Id, DateTime EffectiveDate, decimal PricePerKg, string? Notes, DateTime CreatedAt);

// ──── Inventory ────
public record InventorySummaryResponse(DateTime Date, decimal TotalWeightKg, decimal TotalAmount, int TransactionCount);

// ──── Pagination ────
public record PagedRequest(int Page = 1, int PageSize = 20, string? Search = null);
public record PagedResponse<T>(IReadOnlyList<T> Items, int TotalCount, int Page, int PageSize)
{
    public int TotalPages => (int)Math.Ceiling((double)TotalCount / PageSize);
}
