using CopraLogbook.Application.DTOs;
using CopraLogbook.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CopraLogbook.API.Controllers;

[Authorize(Roles = "Admin,Cashier")]
public class SellersController : BaseApiController
{
    private readonly ISellerService _sellerService;

    public SellersController(ISellerService sellerService) => _sellerService = sellerService;

    [HttpGet]
    public async Task<ActionResult<PagedResponse<SellerResponse>>> GetAll(
        [FromQuery] int page = 1, [FromQuery] int pageSize = 20, [FromQuery] string? search = null, [FromQuery] string? type = null)
        => Ok(await _sellerService.GetAllAsync(new PagedRequest(page, pageSize, search), type));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<SellerResponse>> GetById(Guid id)
        => Ok(await _sellerService.GetByIdAsync(id));

    [HttpGet("{id:guid}/profile")]
    public async Task<ActionResult<SellerProfileResponse>> GetProfile(Guid id)
        => Ok(await _sellerService.GetProfileAsync(id));

    [HttpGet("check-duplicate")]
    public async Task<ActionResult<IReadOnlyList<SellerResponse>>> CheckDuplicate([FromQuery] string name, [FromQuery] Guid? excludeId = null)
        => Ok(await _sellerService.CheckDuplicateNameAsync(name, excludeId));

    [HttpPost]
    public async Task<ActionResult<SellerResponse>> Create([FromBody] CreateSellerRequest request)
    {
        var result = await _sellerService.CreateAsync(request, GetCurrentUserId());
        return CreatedAtAction(nameof(GetById), new { id = result.Id }, result);
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<SellerResponse>> Update(Guid id, [FromBody] UpdateSellerRequest request)
        => Ok(await _sellerService.UpdateAsync(id, request));

    [HttpPost("transfer-member")]
    public async Task<ActionResult<SellerResponse>> TransferMember([FromBody] TransferMemberRequest request)
        => Ok(await _sellerService.TransferMemberAsync(request));

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Delete(Guid id)
    {
        await _sellerService.DeleteAsync(id);
        return NoContent();
    }
}
