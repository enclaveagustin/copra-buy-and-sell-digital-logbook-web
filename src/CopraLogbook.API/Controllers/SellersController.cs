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
        [FromQuery] int page = 1, [FromQuery] int pageSize = 20, [FromQuery] string? search = null)
        => Ok(await _sellerService.GetAllAsync(new PagedRequest(page, pageSize, search)));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<SellerResponse>> GetById(Guid id)
        => Ok(await _sellerService.GetByIdAsync(id));

    [HttpPost]
    public async Task<ActionResult<SellerResponse>> Create([FromBody] CreateSellerRequest request)
    {
        var result = await _sellerService.CreateAsync(request, GetCurrentUserId());
        return CreatedAtAction(nameof(GetById), new { id = result.Id }, result);
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<SellerResponse>> Update(Guid id, [FromBody] UpdateSellerRequest request)
        => Ok(await _sellerService.UpdateAsync(id, request));

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Delete(Guid id)
    {
        await _sellerService.DeleteAsync(id);
        return NoContent();
    }
}
