using CopraLogbook.Application.DTOs;
using CopraLogbook.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CopraLogbook.API.Controllers;

[Authorize(Roles = "Admin,Cashier")]
public class CreditsController : BaseApiController
{
    private readonly ICreditService _creditService;

    public CreditsController(ICreditService creditService) => _creditService = creditService;

    [HttpGet]
    public async Task<ActionResult<PagedResponse<CreditResponse>>> GetAll(
        [FromQuery] int page = 1, [FromQuery] int pageSize = 20,
        [FromQuery] string? search = null, [FromQuery] string? status = null, [FromQuery] bool? isFinancing = null)
        => Ok(await _creditService.GetAllAsync(new PagedRequest(page, pageSize, search), status, isFinancing));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<CreditResponse>> GetById(Guid id)
        => Ok(await _creditService.GetByIdAsync(id));

    [HttpGet("by-seller/{sellerId:guid}")]
    public async Task<ActionResult<PagedResponse<CreditResponse>>> GetBySeller(
        Guid sellerId, [FromQuery] int page = 1, [FromQuery] int pageSize = 20, [FromQuery] string? search = null)
        => Ok(await _creditService.GetBySellerAsync(sellerId, new PagedRequest(page, pageSize, search)));

    [HttpPost]
    public async Task<ActionResult<CreditResponse>> Create([FromBody] CreateCreditRequest request)
    {
        var result = await _creditService.CreateAsync(request, GetCurrentUserId());
        return CreatedAtAction(nameof(GetById), new { id = result.Id }, result);
    }

    [HttpPost("financing")]
    public async Task<ActionResult<CreditResponse>> CreateFinancing([FromBody] CreateFinancingRequest request)
    {
        var result = await _creditService.CreateFinancingAsync(request, GetCurrentUserId());
        return CreatedAtAction(nameof(GetById), new { id = result.Id }, result);
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<CreditResponse>> Update(Guid id, [FromBody] UpdateCreditRequest request)
        => Ok(await _creditService.UpdateAsync(id, request));

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id)
    {
        await _creditService.DeleteAsync(id);
        return NoContent();
    }

    [HttpPost("consolidate")]
    public async Task<ActionResult<CreditResponse>> Consolidate([FromBody] ConsolidateCreditsRequest request)
    {
        var result = await _creditService.ConsolidateAsync(request, GetCurrentUserId());
        return CreatedAtAction(nameof(GetById), new { id = result.Id }, result);
    }
}
