using CopraLogbook.Application.DTOs;
using CopraLogbook.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CopraLogbook.API.Controllers;

[Authorize(Roles = "Admin,Cashier")]
public class PriceHistoryController : BaseApiController
{
    private readonly IPriceHistoryService _priceHistoryService;

    public PriceHistoryController(IPriceHistoryService priceHistoryService) => _priceHistoryService = priceHistoryService;

    [HttpGet]
    public async Task<ActionResult<PagedResponse<PriceHistoryResponse>>> GetAll(
        [FromQuery] int page = 1, [FromQuery] int pageSize = 20)
        => Ok(await _priceHistoryService.GetAllAsync(new PagedRequest(page, pageSize)));

    [HttpGet("current")]
    public async Task<ActionResult<PriceHistoryResponse>> GetCurrent()
    {
        var current = await _priceHistoryService.GetCurrentPriceAsync();
        if (current is null) return NotFound(new { message = "No price has been set yet." });
        return Ok(current);
    }

    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<PriceHistoryResponse>> SetPrice([FromBody] SetPriceRequest request)
        => Ok(await _priceHistoryService.SetPriceAsync(request, GetCurrentUserId()));
}
