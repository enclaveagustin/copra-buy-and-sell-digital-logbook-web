using System.IO.Compression;
using System.Text;
using CopraLogbook.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CopraLogbook.API.Controllers;

[Authorize(Roles = "Admin")]
public class BackupController : BaseApiController
{
    private readonly AppDbContext _db;
    private readonly IConfiguration _config;

    public BackupController(AppDbContext db, IConfiguration config)
    {
        _db = db;
        _config = config;
    }

    /// <summary>
    /// Downloads a backup as a ZIP containing CSV files for all tables.
    /// </summary>
    [HttpGet("download")]
    public async Task<IActionResult> DownloadBackup()
    {
        var timestamp = DateTime.Now.ToString("yyyy-MM-dd_HHmmss");
        
        using var memoryStream = new MemoryStream();
        using (var archive = new ZipArchive(memoryStream, ZipArchiveMode.Create, true))
        {
            // Export Sellers
            var sellers = await _db.Sellers.IgnoreQueryFilters().ToListAsync();
            var sellersCsv = new StringBuilder();
            sellersCsv.AppendLine("Id,FullName,Address,ContactNumber,Type,LogbookPageNumber,AreaName,ParentSellerId,IsDeleted,CreatedAt,UpdatedAt");
            foreach (var s in sellers)
            {
                sellersCsv.AppendLine($"\"{s.Id}\",\"{Escape(s.FullName)}\",\"{Escape(s.Address)}\",\"{Escape(s.ContactNumber)}\",\"{s.Type}\",\"{Escape(s.LogbookPageNumber)}\",\"{Escape(s.AreaName)}\",\"{s.ParentSellerId}\",{s.IsDeleted},\"{s.CreatedAt:MM/dd/yy HH:mm}\",\"{s.UpdatedAt:MM/dd/yy HH:mm}\"");
            }
            AddCsvToZip(archive, "sellers.csv", sellersCsv.ToString());

            // Export Transactions
            var transactions = await _db.Transactions.IgnoreQueryFilters().Include(t => t.Seller).ToListAsync();
            var txnCsv = new StringBuilder();
            txnCsv.AppendLine("Id,SellerId,SellerName,Date,WeightKg,PricePerKg,TotalAmount,IsDeleted,CreatedAt,UpdatedAt");
            foreach (var t in transactions)
            {
                txnCsv.AppendLine($"\"{t.Id}\",\"{t.SellerId}\",\"{Escape(t.Seller?.FullName)}\",\"{t.Date:MM/dd/yy}\",{t.WeightKg},{t.PricePerKg},{t.TotalAmount},{t.IsDeleted},\"{t.CreatedAt:MM/dd/yy HH:mm}\",\"{t.UpdatedAt:MM/dd/yy HH:mm}\"");
            }
            AddCsvToZip(archive, "transactions.csv", txnCsv.ToString());

            // Export Credits
            var credits = await _db.Credits.IgnoreQueryFilters().Include(c => c.Seller).ToListAsync();
            var creditsCsv = new StringBuilder();
            creditsCsv.AppendLine("Id,SellerId,SellerName,TransactionId,DateIssued,AmountBorrowed,InterestRate,InterestAmount,TotalWithInterest,Status,IsFinancing,Remarks,IsDeleted,CreatedAt,UpdatedAt");
            foreach (var c in credits)
            {
                creditsCsv.AppendLine($"\"{c.Id}\",\"{c.SellerId}\",\"{Escape(c.Seller?.FullName)}\",\"{c.TransactionId}\",\"{c.DateIssued:MM/dd/yy}\",{c.AmountBorrowed},{c.InterestRate},{c.InterestAmount},{c.TotalWithInterest},\"{c.Status}\",{c.IsFinancing},\"{Escape(c.Remarks)}\",{c.IsDeleted},\"{c.CreatedAt:MM/dd/yy HH:mm}\",\"{c.UpdatedAt:MM/dd/yy HH:mm}\"");
            }
            AddCsvToZip(archive, "credits.csv", creditsCsv.ToString());

            // Export Payments
            var payments = await _db.Payments.IgnoreQueryFilters().Include(p => p.Credit).ThenInclude(c => c!.Seller).ToListAsync();
            var paymentsCsv = new StringBuilder();
            paymentsCsv.AppendLine("Id,CreditId,SellerName,PaymentDate,AmountPaid,IsDeleted,CreatedAt,UpdatedAt");
            foreach (var p in payments)
            {
                paymentsCsv.AppendLine($"\"{p.Id}\",\"{p.CreditId}\",\"{Escape(p.Credit?.Seller?.FullName)}\",\"{p.PaymentDate:MM/dd/yy}\",{p.AmountPaid},{p.IsDeleted},\"{p.CreatedAt:MM/dd/yy HH:mm}\",\"{p.UpdatedAt:MM/dd/yy HH:mm}\"");
            }
            AddCsvToZip(archive, "payments.csv", paymentsCsv.ToString());

            // Export Price History
            var prices = await _db.PriceHistories.IgnoreQueryFilters().ToListAsync();
            var pricesCsv = new StringBuilder();
            pricesCsv.AppendLine("Id,PricePerKg,EffectiveDate,Notes,SetBy,IsDeleted,CreatedAt,UpdatedAt");
            foreach (var p in prices)
            {
                pricesCsv.AppendLine($"\"{p.Id}\",{p.PricePerKg},\"{p.EffectiveDate:MM/dd/yy}\",\"{Escape(p.Notes)}\",\"{p.SetBy}\",{p.IsDeleted},\"{p.CreatedAt:MM/dd/yy HH:mm}\",\"{p.UpdatedAt:MM/dd/yy HH:mm}\"");
            }
            AddCsvToZip(archive, "price_history.csv", pricesCsv.ToString());

            // Export Users (no passwords)
            var users = await _db.Users.IgnoreQueryFilters().ToListAsync();
            var usersCsv = new StringBuilder();
            usersCsv.AppendLine("Id,Username,FullName,Role,IsLocked,IsDeleted,CreatedAt,UpdatedAt");
            foreach (var u in users)
            {
                usersCsv.AppendLine($"\"{u.Id}\",\"{Escape(u.Username)}\",\"{Escape(u.FullName)}\",\"{u.Role}\",{u.IsLocked},{u.IsDeleted},\"{u.CreatedAt:MM/dd/yy HH:mm}\",\"{u.UpdatedAt:MM/dd/yy HH:mm}\"");
            }
            AddCsvToZip(archive, "users.csv", usersCsv.ToString());
        }

        memoryStream.Position = 0;
        var fileName = $"copralogbook_backup_{timestamp}.zip";
        return File(memoryStream.ToArray(), "application/zip", fileName);
    }

    private static void AddCsvToZip(ZipArchive archive, string fileName, string content)
    {
        var entry = archive.CreateEntry(fileName, CompressionLevel.Optimal);
        using var writer = new StreamWriter(entry.Open(), Encoding.UTF8);
        writer.Write(content);
    }

    private static string Escape(string? value) =>
        value?.Replace("\"", "\"\"") ?? "";

    // ───────────────────── Database-level Export ─────────────────────

    /// <summary>
    /// Downloads the SQLite database file directly for transfer to another device.
    /// </summary>
    [HttpGet("export-db")]
    public async Task<IActionResult> ExportDatabase()
    {
        var dbPath = GetDatabasePath();
        if (dbPath == null || !System.IO.File.Exists(dbPath))
            return NotFound("Database file not found.");

        // Ensure all pending changes are flushed
        await _db.Database.ExecuteSqlRawAsync("PRAGMA wal_checkpoint(TRUNCATE)");

        var timestamp = DateTime.Now.ToString("yyyy-MM-dd_HHmmss");
        var fileName = $"copralogbook_db_{timestamp}.zip";

        using var memoryStream = new MemoryStream();
        using (var archive = new ZipArchive(memoryStream, ZipArchiveMode.Create, true))
        {
            archive.CreateEntryFromFile(dbPath, "copralogbook.db", CompressionLevel.Optimal);
        }

        memoryStream.Position = 0;
        return File(memoryStream.ToArray(), "application/zip", fileName);
    }

    /// <summary>
    /// Imports a database backup ZIP (containing copralogbook.db) to replace current data.
    /// </summary>
    [HttpPost("import-db")]
    public async Task<IActionResult> ImportDatabase(IFormFile file)
    {
        if (file == null || file.Length == 0)
            return BadRequest("No file uploaded.");

        if (!file.FileName.EndsWith(".zip", StringComparison.OrdinalIgnoreCase))
            return BadRequest("File must be a .zip archive.");

        // Size limit: 100MB
        if (file.Length > 100 * 1024 * 1024)
            return BadRequest("File too large. Maximum 100MB.");

        var dbPath = GetDatabasePath();
        if (dbPath == null)
            return BadRequest("Could not determine database path.");

        // Extract and validate the ZIP
        using var zipStream = new MemoryStream();
        await file.CopyToAsync(zipStream);
        zipStream.Position = 0;

        byte[]? dbBytes = null;
        using (var archive = new ZipArchive(zipStream, ZipArchiveMode.Read))
        {
            var dbEntry = archive.GetEntry("copralogbook.db");
            if (dbEntry == null)
                return BadRequest("ZIP does not contain 'copralogbook.db'.");

            using var entryStream = dbEntry.Open();
            using var ms = new MemoryStream();
            await entryStream.CopyToAsync(ms);
            dbBytes = ms.ToArray();
        }

        // Validate it's a valid SQLite file (header: "SQLite format 3\0")
        if (dbBytes.Length < 16 || Encoding.ASCII.GetString(dbBytes, 0, 15) != "SQLite format 3")
            return BadRequest("Invalid database file.");

        // Close current connection, replace the file, then it'll reconnect
        await _db.Database.CloseConnectionAsync();

        // Create backup of current DB before replacing
        var backupPath = dbPath + ".bak";
        if (System.IO.File.Exists(dbPath))
            System.IO.File.Copy(dbPath, backupPath, overwrite: true);

        try
        {
            // Remove WAL/SHM files if they exist
            var walPath = dbPath + "-wal";
            var shmPath = dbPath + "-shm";
            if (System.IO.File.Exists(walPath)) System.IO.File.Delete(walPath);
            if (System.IO.File.Exists(shmPath)) System.IO.File.Delete(shmPath);

            await System.IO.File.WriteAllBytesAsync(dbPath, dbBytes);

            // Verify the new database is accessible
            await _db.Database.OpenConnectionAsync();
            await _db.Database.ExecuteSqlRawAsync("SELECT 1");

            return Ok(new { message = "Database imported successfully. Please restart the application." });
        }
        catch
        {
            // Restore backup on failure
            if (System.IO.File.Exists(backupPath))
                System.IO.File.Copy(backupPath, dbPath, overwrite: true);

            return StatusCode(500, "Import failed. Previous database has been restored.");
        }
    }

    private string? GetDatabasePath()
    {
        var connStr = _config.GetConnectionString("DefaultConnection");
        if (connStr == null) return null;

        const string prefix = "Data Source=";
        var idx = connStr.IndexOf(prefix, StringComparison.OrdinalIgnoreCase);
        if (idx < 0) return null;

        var path = connStr[(idx + prefix.Length)..].Trim();
        if (!Path.IsPathRooted(path))
            path = Path.Combine(AppContext.BaseDirectory, path);

        return path;
    }
}
