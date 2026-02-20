using CopraLogbook.Application.DTOs;

namespace CopraLogbook.Application.Interfaces;

public interface IPaymentService
{
    Task<PagedResponse<PaymentResponse>> GetByCreditIdAsync(Guid creditId, PagedRequest request);
    Task<PaymentResponse> RecordPaymentAsync(CreatePaymentRequest request, Guid userId);
}
