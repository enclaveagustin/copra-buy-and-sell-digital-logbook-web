using CopraLogbook.Application.DTOs;
using CopraLogbook.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CopraLogbook.API.Controllers;

[Authorize(Roles = "Admin,Cashier")]
public class InventoryController : BaseApiController
{
    private readonly IInventoryService _inventoryService;

    public InventoryController(IInventoryService inventoryService) => _inventoryService = inventoryService;

    [HttpGet("summary")]
    public async Task<ActionResult<IReadOnlyList<InventorySummaryResponse>>> GetSummary(
        [FromQuery] string period = "daily", [FromQuery] DateTime? date = null)
    {
        var targetDate = date ?? DateTime.UtcNow;
        return Ok(await _inventoryService.GetSummaryAsync(period, targetDate));
    }
}
