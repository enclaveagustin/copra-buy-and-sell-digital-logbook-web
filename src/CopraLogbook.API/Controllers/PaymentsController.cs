using CopraLogbook.Application.DTOs;
using CopraLogbook.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CopraLogbook.API.Controllers;

[Authorize(Roles = "Admin,Cashier")]
public class PaymentsController : BaseApiController
{
    private readonly IPaymentService _paymentService;

    public PaymentsController(IPaymentService paymentService) => _paymentService = paymentService;

    [HttpGet("by-credit/{creditId:guid}")]
    public async Task<ActionResult<PagedResponse<PaymentResponse>>> GetByCreditId(
        Guid creditId, [FromQuery] int page = 1, [FromQuery] int pageSize = 20)
        => Ok(await _paymentService.GetByCreditIdAsync(creditId, new PagedRequest(page, pageSize)));

    [HttpPost]
    public async Task<ActionResult<PaymentResponse>> RecordPayment([FromBody] CreatePaymentRequest request)
    {
        var result = await _paymentService.RecordPaymentAsync(request, GetCurrentUserId());
        return CreatedAtAction(nameof(GetByCreditId), new { creditId = result.CreditId }, result);
    }
}
