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

    [HttpPost("{id:guid}/signature")]
    public async Task<ActionResult<SellerResponse>> UploadSignature(Guid id, IFormFile file)
    {
        if (file == null || file.Length == 0)
            return BadRequest(new { detail = "No file provided." });

        if (file.Length > 2 * 1024 * 1024) // 2MB limit
            return BadRequest(new { detail = "File size exceeds 2MB limit." });

        var allowedExtensions = new[] { ".jpg", ".jpeg", ".png" };
        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (!allowedExtensions.Contains(ext))
            return BadRequest(new { detail = "Invalid file type. Allowed: jpg, jpeg, png." });

        var uploadPath = Path.Combine(Directory.GetCurrentDirectory(), "seller-signatures");
        Directory.CreateDirectory(uploadPath);

        var fileName = $"{id}{ext}";
        var filePath = Path.Combine(uploadPath, fileName);

        // Delete existing signatures for this seller
        foreach (var existing in Directory.GetFiles(uploadPath, $"{id}.*"))
            System.IO.File.Delete(existing);

        await using var stream = new FileStream(filePath, FileMode.Create);
        await file.CopyToAsync(stream);

        var result = await _sellerService.UploadSignatureAsync(id, fileName);
        return Ok(result);
    }

    [HttpPost("{id:guid}/signature/base64")]
    public async Task<ActionResult<SellerResponse>> UploadSignatureBase64(Guid id, [FromBody] SignatureBase64Request request)
    {
        if (string.IsNullOrWhiteSpace(request.Base64Data))
            return BadRequest(new { detail = "No signature data provided." });

        var bytes = Convert.FromBase64String(request.Base64Data);
        if (bytes.Length > 2 * 1024 * 1024) // 2MB limit
            return BadRequest(new { detail = "Signature data exceeds 2MB limit." });

        var uploadPath = Path.Combine(Directory.GetCurrentDirectory(), "seller-signatures");
        Directory.CreateDirectory(uploadPath);

        var fileName = $"{id}.png";
        var filePath = Path.Combine(uploadPath, fileName);

        // Delete existing signatures for this seller
        foreach (var existing in Directory.GetFiles(uploadPath, $"{id}.*"))
            System.IO.File.Delete(existing);

        await System.IO.File.WriteAllBytesAsync(filePath, bytes);

        var result = await _sellerService.UploadSignatureAsync(id, fileName);
        return Ok(result);
    }

    [HttpGet("{id:guid}/signature")]
    public IActionResult GetSignature(Guid id)
    {
        var uploadPath = Path.Combine(Directory.GetCurrentDirectory(), "seller-signatures");
        foreach (var ext in new[] { ".png", ".jpg", ".jpeg" })
        {
            var filePath = Path.Combine(uploadPath, $"{id}{ext}");
            if (System.IO.File.Exists(filePath))
            {
                var contentType = ext switch
                {
                    ".png" => "image/png",
                    ".jpg" or ".jpeg" => "image/jpeg",
                    _ => "application/octet-stream"
                };
                return PhysicalFile(filePath, contentType);
            }
        }
        return NotFound(new { message = "Signature not found." });
    }
}
