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
        [FromQuery] string? search = null, [FromQuery] string? status = null)
        => Ok(await _creditService.GetAllAsync(new PagedRequest(page, pageSize, search), status));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<CreditResponse>> GetById(Guid id)
        => Ok(await _creditService.GetByIdAsync(id));

    [HttpPost]
    public async Task<ActionResult<CreditResponse>> Create([FromBody] CreateCreditRequest request)
    {
        var result = await _creditService.CreateAsync(request, GetCurrentUserId());
        return CreatedAtAction(nameof(GetById), new { id = result.Id }, result);
    }
}
