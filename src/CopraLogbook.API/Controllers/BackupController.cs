using CopraLogbook.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CopraLogbook.API.Controllers;

[Authorize(Roles = "Admin")]
public class BackupController : BaseApiController
{
    private readonly AppDbContext _db;

    public BackupController(AppDbContext db) => _db = db;

    /// <summary>
    /// Downloads a backup copy of the SQLite database file.
    /// </summary>
    [HttpGet("download")]
    public async Task<IActionResult> DownloadBackup()
    {
        var connString = _db.Database.GetConnectionString();
        if (string.IsNullOrEmpty(connString))
            return BadRequest("Database connection string not found.");

        // Extract Data Source path from connection string
        var dbPath = connString
            .Split(';')
            .Select(p => p.Trim())
            .FirstOrDefault(p => p.StartsWith("Data Source=", StringComparison.OrdinalIgnoreCase))
            ?.Substring("Data Source=".Length)
            .Trim();

        if (string.IsNullOrEmpty(dbPath) || !System.IO.File.Exists(dbPath))
            return NotFound("Database file not found.");

        // Use SQLite backup by copying the WAL-mode checkpoint first
        try
        {
            using var backupConn = new Microsoft.Data.Sqlite.SqliteConnection($"Data Source={dbPath}");
            await backupConn.OpenAsync();
            using var cmd = backupConn.CreateCommand();
            cmd.CommandText = "PRAGMA wal_checkpoint(FULL)";
            await cmd.ExecuteNonQueryAsync();
        }
        catch
        {
            // Ignore checkpoint errors — file copy will still work for most cases
        }

        var timestamp = DateTime.Now.ToString("yyyy-MM-dd_HHmmss");
        var fileName = $"copralogbook_backup_{timestamp}.db";

        var fileBytes = await System.IO.File.ReadAllBytesAsync(dbPath);
        return File(fileBytes, "application/octet-stream", fileName);
    }
}
