namespace CopraLogbook.Application.DTOs;

// ──── Auth ────
public record LoginRequest(string Username, string Password);
public record LoginResponse(string AccessToken, string FullName, string Role);
public record RefreshResponse(string AccessToken);

// ──── User ────
public record CreateUserRequest(string Username, string Password, string FullName, string Role);
public record UpdateUserRequest(string FullName, string? Password, string Role);
public record UserResponse(Guid Id, string Username, string FullName, string Role, bool IsLocked, DateTime CreatedAt);

// ──── Seller ────
public record CreateSellerRequest(string FullName, string? Address, string? ContactNumber);
public record UpdateSellerRequest(string FullName, string? Address, string? ContactNumber);
public record SellerResponse(Guid Id, string FullName, string? Address, string? ContactNumber, DateTime CreatedAt);

// ──── Transaction ────
public record CreateTransactionRequest(Guid SellerId, DateTime Date, decimal WeightKg, bool HasCredit, decimal? CreditAmount);
public record TransactionResponse(
    Guid Id, Guid SellerId, string SellerName, DateTime Date,
    decimal WeightKg, decimal PricePerKg, decimal TotalAmount,
    bool HasCredit, string? SignaturePath, DateTime CreatedAt);

// ──── Credit ────
public record CreateCreditRequest(Guid TransactionId, decimal AmountBorrowed, string? Remarks);
public record CreditResponse(
    Guid Id, Guid TransactionId, string SellerName,
    decimal AmountBorrowed, decimal InterestRate, decimal InterestAmount,
    decimal TotalWithInterest, string Status, string? Remarks,
    decimal TotalPaid, decimal BalanceRemaining, DateTime CreatedAt);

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
