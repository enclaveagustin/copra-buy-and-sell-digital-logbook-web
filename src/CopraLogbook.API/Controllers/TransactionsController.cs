using CopraLogbook.Application.DTOs;
using CopraLogbook.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CopraLogbook.API.Controllers;

[Authorize(Roles = "Admin,Cashier")]
public class TransactionsController : BaseApiController
{
    private readonly ITransactionService _transactionService;

    public TransactionsController(ITransactionService transactionService) => _transactionService = transactionService;

    [HttpGet]
    public async Task<ActionResult<PagedResponse<TransactionResponse>>> GetAll(
        [FromQuery] int page = 1, [FromQuery] int pageSize = 20, [FromQuery] string? search = null,
        [FromQuery] Guid? sellerId = null, [FromQuery] DateTime? fromDate = null, [FromQuery] DateTime? toDate = null)
        => Ok(await _transactionService.GetAllAsync(new PagedRequest(page, pageSize, search), sellerId, fromDate, toDate));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<TransactionResponse>> GetById(Guid id)
        => Ok(await _transactionService.GetByIdAsync(id));

    [HttpPost]
    public async Task<ActionResult<TransactionResponse>> Create([FromBody] CreateTransactionRequest request)
    {
        var result = await _transactionService.CreateAsync(request, GetCurrentUserId());
        return CreatedAtAction(nameof(GetById), new { id = result.Id }, result);
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<TransactionResponse>> Update(Guid id, [FromBody] UpdateTransactionRequest request)
        => Ok(await _transactionService.UpdateAsync(id, request));

    [HttpPost("{id:guid}/signature")]
    public async Task<IActionResult> UploadSignature(Guid id, IFormFile file)
    {
        if (file is null || file.Length == 0)
            return BadRequest(new { message = "No file uploaded." });

        if (file.Length > 2 * 1024 * 1024) // 2MB limit
            return BadRequest(new { message = "File size exceeds 2MB limit." });

        using var stream = file.OpenReadStream();
        var path = await _transactionService.SaveSignatureAsync(id, stream, file.FileName);
        return Ok(new { signaturePath = path });
    }

    [HttpPost("{id:guid}/signature/base64")]
    public async Task<IActionResult> UploadSignatureBase64(Guid id, [FromBody] SignatureBase64Request request)
    {
        var bytes = Convert.FromBase64String(request.Base64Data);
        if (bytes.Length > 2 * 1024 * 1024) // 2MB limit
            return BadRequest(new { message = "Signature data exceeds 2MB limit." });
        using var stream = new MemoryStream(bytes);
        var path = await _transactionService.SaveSignatureAsync(id, stream, $"{id}.png");
        return Ok(new { signaturePath = path });
    }

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Delete(Guid id)
    {
        await _transactionService.DeleteAsync(id);
        return NoContent();
    }
}

public record SignatureBase64Request(string Base64Data);
