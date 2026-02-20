using CopraLogbook.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CopraLogbook.API.Controllers;

[Authorize(Roles = "Admin")]
public class ReportsController : BaseApiController
{
    private readonly IReportService _reportService;

    public ReportsController(IReportService reportService) => _reportService = reportService;

    [HttpGet("transactions")]
    public async Task<IActionResult> TransactionReport(
        [FromQuery] string format = "pdf",
        [FromQuery] DateTime? from = null,
        [FromQuery] DateTime? to = null)
    {
        var bytes = await _reportService.GenerateTransactionReportAsync(format, from, to);
        return File(bytes, ContentType(format), $"transactions-report.{Extension(format)}");
    }

    [HttpGet("credits")]
    public async Task<IActionResult> CreditReport(
        [FromQuery] string format = "pdf",
        [FromQuery] DateTime? from = null,
        [FromQuery] DateTime? to = null)
    {
        var bytes = await _reportService.GenerateCreditReportAsync(format, from, to);
        return File(bytes, ContentType(format), $"credits-report.{Extension(format)}");
    }

    [HttpGet("inventory")]
    public async Task<IActionResult> InventoryReport(
        [FromQuery] string format = "pdf",
        [FromQuery] DateTime? from = null,
        [FromQuery] DateTime? to = null)
    {
        var bytes = await _reportService.GenerateInventoryReportAsync(format, from, to);
        return File(bytes, ContentType(format), $"inventory-report.{Extension(format)}");
    }

    private static string ContentType(string format) => format.ToLowerInvariant() == "pdf"
        ? "application/pdf"
        : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    private static string Extension(string format) => format.ToLowerInvariant() == "pdf" ? "pdf" : "xlsx";
}
