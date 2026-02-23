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

    public BackupController(AppDbContext db) => _db = db;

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
}
