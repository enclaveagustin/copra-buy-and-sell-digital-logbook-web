using CopraLogbook.Application.DTOs;

namespace CopraLogbook.Application.Interfaces;

public interface ITransactionService
{
    Task<PagedResponse<TransactionResponse>> GetAllAsync(PagedRequest request, Guid? sellerId = null, DateTime? fromDate = null, DateTime? toDate = null);
    Task<TransactionResponse> GetByIdAsync(Guid id);
    Task<TransactionResponse> CreateAsync(CreateTransactionRequest request, Guid userId);
    Task<TransactionResponse> UpdateAsync(Guid id, UpdateTransactionRequest request);
    Task DeleteAsync(Guid id);
    Task<string> SaveSignatureAsync(Guid transactionId, Stream fileStream, string fileName);
}
