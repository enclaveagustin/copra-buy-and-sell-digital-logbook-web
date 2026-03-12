using CopraLogbook.Application.DTOs;
using CopraLogbook.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CopraLogbook.API.Controllers;

[Authorize(Roles = "Admin")]
public class UsersController : BaseApiController
{
    private readonly IUserService _userService;

    public UsersController(IUserService userService) => _userService = userService;

    [HttpGet]
    public async Task<ActionResult<PagedResponse<UserResponse>>> GetAll(
        [FromQuery] int page = 1, [FromQuery] int pageSize = 20, [FromQuery] string? search = null)
        => Ok(await _userService.GetAllAsync(new PagedRequest(page, pageSize, search)));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<UserResponse>> GetById(Guid id)
        => Ok(await _userService.GetByIdAsync(id));

    [HttpPost]
    public async Task<ActionResult<UserResponse>> Create([FromBody] CreateUserRequest request)
    {
        var result = await _userService.CreateAsync(request);
        return CreatedAtAction(nameof(GetById), new { id = result.Id }, result);
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<UserResponse>> Update(Guid id, [FromBody] UpdateUserRequest request)
        => Ok(await _userService.UpdateAsync(id, request));

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id)
    {
        await _userService.DeleteAsync(id);
        return NoContent();
    }

    [HttpPost("{id:guid}/toggle-lock")]
    public async Task<IActionResult> ToggleLock(Guid id)
    {
        await _userService.ToggleLockAsync(id);
        return NoContent();
    }

    [HttpPost("{id:guid}/profile-picture")]
    public async Task<ActionResult<UserResponse>> UploadProfilePicture(Guid id, IFormFile file)
    {
        if (file == null || file.Length == 0)
            return BadRequest(new { detail = "No file provided." });

        if (file.Length > 5 * 1024 * 1024) // 5MB limit
            return BadRequest(new { detail = "File size exceeds 5MB limit." });

        var allowedExtensions = new[] { ".jpg", ".jpeg", ".png", ".gif", ".webp" };
        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (!allowedExtensions.Contains(ext))
            return BadRequest(new { detail = "Invalid file type. Allowed: jpg, jpeg, png, gif, webp." });

        var uploadPath = Path.Combine(Directory.GetCurrentDirectory(), "profile-pictures");
        Directory.CreateDirectory(uploadPath);

        var fileName = $"{id}{ext}";
        var filePath = Path.Combine(uploadPath, fileName);

        // Delete existing profile pictures for this user
        foreach (var existing in Directory.GetFiles(uploadPath, $"{id}.*"))
            System.IO.File.Delete(existing);

        await using var stream = new FileStream(filePath, FileMode.Create);
        await file.CopyToAsync(stream);

        var result = await _userService.UploadProfilePictureAsync(id, fileName);
        return Ok(result);
    }

    [HttpGet("{id:guid}/profile-picture")]
    public IActionResult GetProfilePicture(Guid id)
    {
        var uploadPath = Path.Combine(Directory.GetCurrentDirectory(), "profile-pictures");
        foreach (var ext in new[] { ".png", ".jpg", ".jpeg", ".gif", ".webp" })
        {
            var filePath = Path.Combine(uploadPath, $"{id}{ext}");
            if (System.IO.File.Exists(filePath))
            {
                var contentType = ext switch
                {
                    ".png" => "image/png",
                    ".jpg" or ".jpeg" => "image/jpeg",
                    ".gif" => "image/gif",
                    ".webp" => "image/webp",
                    _ => "application/octet-stream"
                };
                return PhysicalFile(filePath, contentType);
            }
        }
        return NotFound(new { message = "Profile picture not found." });
    }
}
