using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;

namespace CopraLogbook.API.Controllers;

[Authorize(Roles = "Admin,Cashier")]
public class SignaturesController : BaseApiController
{
    private readonly IConfiguration _config;

    public SignaturesController(IConfiguration config) => _config = config;

    [HttpGet("{transactionId:guid}")]
    public IActionResult GetSignature(Guid transactionId)
    {
        var signaturePath = _config["FileStorage:SignaturePath"]
            ?? Path.Combine(Directory.GetCurrentDirectory(), "signatures");

        // Try common extensions
        foreach (var ext in new[] { ".png", ".jpg", ".jpeg" })
        {
            var filePath = Path.Combine(signaturePath, $"{transactionId}{ext}");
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
