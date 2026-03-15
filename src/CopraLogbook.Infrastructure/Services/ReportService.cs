using ClosedXML.Excel;
using CopraLogbook.Application.Interfaces;
using CopraLogbook.Domain.Enums;
using CopraLogbook.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace CopraLogbook.Infrastructure.Services;

public class ReportService : IReportService
{
    private readonly AppDbContext _db;

    public ReportService(AppDbContext db) => _db = db;

    // ───────────────────── Transaction Report ─────────────────────

    public async Task<byte[]> GenerateTransactionReportAsync(string format, DateTime? from = null, DateTime? to = null)
    {
        var query = _db.Transactions.Include(t => t.Seller).AsQueryable();
        if (from.HasValue) query = query.Where(t => t.Date >= from.Value);
        if (to.HasValue) query = query.Where(t => t.Date <= to.Value);

        var transactions = await query.OrderByDescending(t => t.Date).ToListAsync();

        var totalWeight = transactions.Sum(t => t.WeightKg);
        var totalAmount = transactions.Sum(t => t.TotalAmount);
        var totalCount = transactions.Count;

        return format.ToLowerInvariant() == "pdf"
            ? GenerateTransactionPdf(transactions, totalWeight, totalAmount, totalCount, from, to)
            : GenerateTransactionExcel(transactions, totalWeight, totalAmount, totalCount, from, to);
    }

    private static byte[] GenerateTransactionPdf(
        List<Domain.Entities.Transaction> transactions,
        decimal totalWeight, decimal totalAmount, int totalCount,
        DateTime? from, DateTime? to)
    {
        var document = Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4.Landscape());
                page.Margin(30);
                page.DefaultTextStyle(x => x.FontSize(9));

                page.Header().Element(h => ComposeHeader(h, "Transaction Summary Report", from, to));

                page.Content().PaddingVertical(10).Column(col =>
                {
                    // Summary row
                    col.Item().PaddingBottom(8).Row(row =>
                    {
                        row.RelativeItem().Text($"Total Transactions: {totalCount}").Bold();
                        row.RelativeItem().Text($"Total Sacks: {transactions.Sum(t => t.NumberOfSacks)}").Bold();
                        row.RelativeItem().Text($"Total Weight: {totalWeight:N2} kg").Bold();
                        row.RelativeItem().Text($"Total Revenue: ₱{totalAmount:N2}").Bold();
                    });

                    col.Item().Table(table =>
                    {
                        table.ColumnsDefinition(cols =>
                        {
                            cols.ConstantColumn(30);   // #
                            cols.RelativeColumn(2);    // Date
                            cols.RelativeColumn(3);    // Seller
                            cols.RelativeColumn(1);    // Sacks
                            cols.RelativeColumn(1.5f); // Gross Weight
                            cols.RelativeColumn(1.2f); // Tare
                            cols.RelativeColumn(1.5f); // Net Weight
                            cols.RelativeColumn(1.5f); // Price/kg
                            cols.RelativeColumn(2);    // Total
                            cols.RelativeColumn(1);    // Credit
                        });

                        table.Header(header =>
                        {
                            var style = TextStyle.Default.FontSize(8).Bold();
                            header.Cell().Background(Colors.Indigo.Lighten4).Padding(4).Text("#").Style(style);
                            header.Cell().Background(Colors.Indigo.Lighten4).Padding(4).Text("Date").Style(style);
                            header.Cell().Background(Colors.Indigo.Lighten4).Padding(4).Text("Seller").Style(style);
                            header.Cell().Background(Colors.Indigo.Lighten4).Padding(4).AlignRight().Text("Sacks").Style(style);
                            header.Cell().Background(Colors.Indigo.Lighten4).Padding(4).AlignRight().Text("Gross (kg)").Style(style);
                            header.Cell().Background(Colors.Indigo.Lighten4).Padding(4).AlignRight().Text("Tare (kg)").Style(style);
                            header.Cell().Background(Colors.Indigo.Lighten4).Padding(4).AlignRight().Text("Net (kg)").Style(style);
                            header.Cell().Background(Colors.Indigo.Lighten4).Padding(4).AlignRight().Text("Price/kg").Style(style);
                            header.Cell().Background(Colors.Indigo.Lighten4).Padding(4).AlignRight().Text("Total Amount").Style(style);
                            header.Cell().Background(Colors.Indigo.Lighten4).Padding(4).AlignCenter().Text("Credit").Style(style);
                        });

                        for (var i = 0; i < transactions.Count; i++)
                        {
                            var t = transactions[i];
                            var bg = i % 2 == 0 ? Colors.White : Colors.Grey.Lighten4;

                            table.Cell().Background(bg).Padding(3).Text($"{i + 1}");
                            table.Cell().Background(bg).Padding(3).Text(t.Date.ToString("MM/dd/yy"));
                            table.Cell().Background(bg).Padding(3).Text(t.Seller?.FullName ?? "—");
                            table.Cell().Background(bg).Padding(3).AlignRight().Text($"{t.NumberOfSacks}");
                            table.Cell().Background(bg).Padding(3).AlignRight().Text($"{t.GrossWeightKg:N2}");
                            table.Cell().Background(bg).Padding(3).AlignRight().Text($"{t.TareWeight:N2}");
                            table.Cell().Background(bg).Padding(3).AlignRight().Text($"{t.WeightKg:N2}").Bold();
                            table.Cell().Background(bg).Padding(3).AlignRight().Text($"₱{t.PricePerKg:N2}");
                            table.Cell().Background(bg).Padding(3).AlignRight().Text($"₱{t.TotalAmount:N2}").Bold();
                            table.Cell().Background(bg).Padding(3).AlignCenter().Text(t.HasCredit ? "Yes" : "No");
                        }
                    });
                });

                page.Footer().Element(ComposeFooter);
            });
        });

        using var stream = new MemoryStream();
        document.GeneratePdf(stream);
        return stream.ToArray();
    }

    private static byte[] GenerateTransactionExcel(
        List<Domain.Entities.Transaction> transactions,
        decimal totalWeight, decimal totalAmount, int totalCount,
        DateTime? from, DateTime? to)
    {
        using var workbook = new XLWorkbook();
        var ws = workbook.Worksheets.Add("Transactions");

        // Title
        ws.Cell("A1").Value = "Transaction Summary Report";
        ws.Cell("A1").Style.Font.Bold = true;
        ws.Cell("A1").Style.Font.FontSize = 14;
        ws.Range("A1:J1").Merge();

        var dateRange = FormatDateRange(from, to);
        ws.Cell("A2").Value = dateRange;
        ws.Range("A2:J2").Merge();
        ws.Cell("A2").Style.Font.Italic = true;

        // Headers
        var headerRow = 4;
        string[] headers = ["#", "Date", "Seller", "Sacks", "Gross (kg)", "Tare (kg)", "Net Weight (kg)", "Price/kg (₱)", "Total Amount (₱)", "Has Credit"];
        for (var i = 0; i < headers.Length; i++)
        {
            var cell = ws.Cell(headerRow, i + 1);
            cell.Value = headers[i];
            cell.Style.Font.Bold = true;
            cell.Style.Fill.BackgroundColor = XLColor.FromHtml("#a5b4fc");
            cell.Style.Border.BottomBorder = XLBorderStyleValues.Thin;
        }

        // Data rows
        for (var i = 0; i < transactions.Count; i++)
        {
            var t = transactions[i];
            var row = headerRow + 1 + i;
            ws.Cell(row, 1).Value = i + 1;
            ws.Cell(row, 2).Value = t.Date.ToString("MM/dd/yy");
            ws.Cell(row, 3).Value = t.Seller?.FullName ?? "—";
            ws.Cell(row, 4).Value = t.NumberOfSacks;
            ws.Cell(row, 5).Value = (double)t.GrossWeightKg;
            ws.Cell(row, 5).Style.NumberFormat.Format = "#,##0.00";
            ws.Cell(row, 6).Value = (double)t.TareWeight;
            ws.Cell(row, 6).Style.NumberFormat.Format = "#,##0.00";
            ws.Cell(row, 7).Value = (double)t.WeightKg;
            ws.Cell(row, 7).Style.NumberFormat.Format = "#,##0.00";
            ws.Cell(row, 8).Value = (double)t.PricePerKg;
            ws.Cell(row, 8).Style.NumberFormat.Format = "#,##0.00";
            ws.Cell(row, 9).Value = (double)t.TotalAmount;
            ws.Cell(row, 9).Style.NumberFormat.Format = "#,##0.00";
            ws.Cell(row, 10).Value = t.HasCredit ? "Yes" : "No";
        }

        // Totals row
        var totalsRow = headerRow + 1 + transactions.Count;
        ws.Cell(totalsRow, 1).Value = "TOTAL";
        ws.Cell(totalsRow, 1).Style.Font.Bold = true;
        ws.Cell(totalsRow, 2).Value = $"{totalCount} transactions";
        ws.Cell(totalsRow, 4).Value = transactions.Sum(t => t.NumberOfSacks);
        ws.Cell(totalsRow, 4).Style.Font.Bold = true;
        ws.Cell(totalsRow, 5).Value = (double)transactions.Sum(t => t.GrossWeightKg);
        ws.Cell(totalsRow, 5).Style.NumberFormat.Format = "#,##0.00";
        ws.Cell(totalsRow, 5).Style.Font.Bold = true;
        ws.Cell(totalsRow, 6).Value = (double)transactions.Sum(t => t.TareWeight);
        ws.Cell(totalsRow, 6).Style.NumberFormat.Format = "#,##0.00";
        ws.Cell(totalsRow, 6).Style.Font.Bold = true;
        ws.Cell(totalsRow, 7).Value = (double)totalWeight;
        ws.Cell(totalsRow, 7).Style.NumberFormat.Format = "#,##0.00";
        ws.Cell(totalsRow, 7).Style.Font.Bold = true;
        ws.Cell(totalsRow, 9).Value = (double)totalAmount;
        ws.Cell(totalsRow, 9).Style.NumberFormat.Format = "#,##0.00";
        ws.Cell(totalsRow, 9).Style.Font.Bold = true;

        ws.Columns().AdjustToContents();

        using var stream = new MemoryStream();
        workbook.SaveAs(stream);
        return stream.ToArray();
    }

    // ───────────────────── Credit Report ─────────────────────

    public async Task<byte[]> GenerateCreditReportAsync(string format, DateTime? from = null, DateTime? to = null)
    {
        var query = _db.Credits
            .Include(c => c.Seller)
            .Include(c => c.Payments)
            .AsQueryable();

        if (from.HasValue) query = query.Where(c => c.CreatedAt >= from.Value);
        if (to.HasValue) query = query.Where(c => c.CreatedAt <= to.Value);

        var credits = await query.OrderByDescending(c => c.CreatedAt).ToListAsync();

        var totalBorrowed = credits.Sum(c => c.AmountBorrowed);
        var totalWithInterest = credits.Sum(c => c.TotalWithInterest);
        var totalPaid = credits.Sum(c => c.Payments.Sum(p => p.AmountPaid));
        var totalOutstanding = totalWithInterest - totalPaid;

        return format.ToLowerInvariant() == "pdf"
            ? GenerateCreditPdf(credits, totalBorrowed, totalWithInterest, totalPaid, totalOutstanding, from, to)
            : GenerateCreditExcel(credits, totalBorrowed, totalWithInterest, totalPaid, totalOutstanding, from, to);
    }

    private static byte[] GenerateCreditPdf(
        List<Domain.Entities.Credit> credits,
        decimal totalBorrowed, decimal totalWithInterest, decimal totalPaid, decimal totalOutstanding,
        DateTime? from, DateTime? to)
    {
        var document = Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4.Landscape());
                page.Margin(30);
                page.DefaultTextStyle(x => x.FontSize(9));

                page.Header().Element(h => ComposeHeader(h, "Credits / Utang Report", from, to));

                page.Content().PaddingVertical(10).Column(col =>
                {
                    col.Item().PaddingBottom(8).Row(row =>
                    {
                        row.RelativeItem().Text($"Total Borrowed: ₱{totalBorrowed:N2}").Bold();
                        row.RelativeItem().Text($"With Interest: ₱{totalWithInterest:N2}").Bold();
                        row.RelativeItem().Text($"Total Paid: ₱{totalPaid:N2}").Bold();
                        row.RelativeItem().Text($"Outstanding: ₱{totalOutstanding:N2}").Bold().FontColor(Colors.Red.Medium);
                    });

                    col.Item().Table(table =>
                    {
                        table.ColumnsDefinition(cols =>
                        {
                            cols.ConstantColumn(25);   // #
                            cols.RelativeColumn(2);    // Date
                            cols.RelativeColumn(2.5f); // Seller
                            cols.RelativeColumn(1.5f); // Borrowed
                            cols.RelativeColumn(1);    // Interest
                            cols.RelativeColumn(1.5f); // Total Due
                            cols.RelativeColumn(1.5f); // Paid
                            cols.RelativeColumn(1.5f); // Balance
                            cols.RelativeColumn(1);    // Status
                        });

                        table.Header(header =>
                        {
                            var style = TextStyle.Default.FontSize(8).Bold();
                            string[] labels = ["#", "Date", "Seller", "Borrowed", "Interest", "Total Due", "Paid", "Balance", "Status"];
                            foreach (var label in labels)
                                header.Cell().Background(Colors.Amber.Lighten4).Padding(4)
                                    .Text(label).Style(style);
                        });

                        for (var i = 0; i < credits.Count; i++)
                        {
                            var c = credits[i];
                            var paid = c.Payments.Sum(p => p.AmountPaid);
                            var balance = c.TotalWithInterest - paid;
                            var bg = i % 2 == 0 ? Colors.White : Colors.Grey.Lighten4;

                            table.Cell().Background(bg).Padding(3).Text($"{i + 1}");
                            table.Cell().Background(bg).Padding(3).Text(c.CreatedAt.ToString("MM/dd/yy"));
                            table.Cell().Background(bg).Padding(3).Text(c.Seller?.FullName ?? "—");
                            table.Cell().Background(bg).Padding(3).AlignRight().Text($"₱{c.AmountBorrowed:N2}");
                            table.Cell().Background(bg).Padding(3).AlignRight().Text($"₱{c.InterestAmount:N2}");
                            table.Cell().Background(bg).Padding(3).AlignRight().Text($"₱{c.TotalWithInterest:N2}");
                            table.Cell().Background(bg).Padding(3).AlignRight().Text($"₱{paid:N2}");
                            table.Cell().Background(bg).Padding(3).AlignRight().Text($"₱{balance:N2}");

                            var statusColor = c.Status switch
                            {
                                CreditStatus.Paid => Colors.Green.Medium,
                                CreditStatus.Partial => Colors.Orange.Medium,
                                _ => Colors.Red.Medium,
                            };
                            table.Cell().Background(bg).Padding(3).Text(c.Status.ToString()).FontColor(statusColor).Bold();
                        }

                        // Totals footer row
                        var footerBg = Colors.Amber.Lighten4;
                        var footerStyle = TextStyle.Default.FontSize(8).Bold();
                        var totalBorrowedSum = credits.Sum(c => c.AmountBorrowed);
                        var totalInterestSum = credits.Sum(c => c.InterestAmount);
                        var totalDueSum = credits.Sum(c => c.TotalWithInterest);
                        var totalPaidSum = credits.Sum(c => c.Payments.Sum(p => p.AmountPaid));
                        var totalBalanceSum = totalDueSum - totalPaidSum;

                        table.Cell().Background(footerBg).Padding(3).Text("").Style(footerStyle);
                        table.Cell().Background(footerBg).Padding(3).Text("").Style(footerStyle);
                        table.Cell().Background(footerBg).Padding(3).Text("TOTAL").Style(footerStyle);
                        table.Cell().Background(footerBg).Padding(3).AlignRight().Text($"₱{totalBorrowedSum:N2}").Style(footerStyle);
                        table.Cell().Background(footerBg).Padding(3).AlignRight().Text($"₱{totalInterestSum:N2}").Style(footerStyle);
                        table.Cell().Background(footerBg).Padding(3).AlignRight().Text($"₱{totalDueSum:N2}").Style(footerStyle);
                        table.Cell().Background(footerBg).Padding(3).AlignRight().Text($"₱{totalPaidSum:N2}").Style(footerStyle);
                        table.Cell().Background(footerBg).Padding(3).AlignRight().Text($"₱{totalBalanceSum:N2}").Style(footerStyle).FontColor(Colors.Red.Medium);
                        table.Cell().Background(footerBg).Padding(3).Text("").Style(footerStyle);
                    });
                });

                page.Footer().Element(ComposeFooter);
            });
        });

        using var stream = new MemoryStream();
        document.GeneratePdf(stream);
        return stream.ToArray();
    }

    private static byte[] GenerateCreditExcel(
        List<Domain.Entities.Credit> credits,
        decimal totalBorrowed, decimal totalWithInterest, decimal totalPaid, decimal totalOutstanding,
        DateTime? from, DateTime? to)
    {
        using var workbook = new XLWorkbook();
        var ws = workbook.Worksheets.Add("Credits");

        ws.Cell("A1").Value = "Credits / Utang Report";
        ws.Cell("A1").Style.Font.Bold = true;
        ws.Cell("A1").Style.Font.FontSize = 14;
        ws.Range("A1:I1").Merge();

        ws.Cell("A2").Value = FormatDateRange(from, to);
        ws.Range("A2:I2").Merge();
        ws.Cell("A2").Style.Font.Italic = true;

        var headerRow = 4;
        string[] headers = ["#", "Date", "Seller", "Borrowed (₱)", "Interest (₱)", "Total Due (₱)", "Paid (₱)", "Balance (₱)", "Status"];
        for (var i = 0; i < headers.Length; i++)
        {
            var cell = ws.Cell(headerRow, i + 1);
            cell.Value = headers[i];
            cell.Style.Font.Bold = true;
            cell.Style.Fill.BackgroundColor = XLColor.FromHtml("#fde68a");
            cell.Style.Border.BottomBorder = XLBorderStyleValues.Thin;
        }

        for (var i = 0; i < credits.Count; i++)
        {
            var c = credits[i];
            var paid = c.Payments.Sum(p => p.AmountPaid);
            var balance = c.TotalWithInterest - paid;
            var row = headerRow + 1 + i;

            ws.Cell(row, 1).Value = i + 1;
            ws.Cell(row, 2).Value = c.CreatedAt.ToString("MM/dd/yy");
            ws.Cell(row, 3).Value = c.Seller?.FullName ?? "—";
            ws.Cell(row, 4).Value = (double)c.AmountBorrowed;
            ws.Cell(row, 4).Style.NumberFormat.Format = "#,##0.00";
            ws.Cell(row, 5).Value = (double)c.InterestAmount;
            ws.Cell(row, 5).Style.NumberFormat.Format = "#,##0.00";
            ws.Cell(row, 6).Value = (double)c.TotalWithInterest;
            ws.Cell(row, 6).Style.NumberFormat.Format = "#,##0.00";
            ws.Cell(row, 7).Value = (double)paid;
            ws.Cell(row, 7).Style.NumberFormat.Format = "#,##0.00";
            ws.Cell(row, 8).Value = (double)balance;
            ws.Cell(row, 8).Style.NumberFormat.Format = "#,##0.00";
            ws.Cell(row, 9).Value = c.Status.ToString();
        }

        // Totals
        var totalsRow = headerRow + 1 + credits.Count;
        ws.Cell(totalsRow, 1).Value = "TOTAL";
        ws.Cell(totalsRow, 1).Style.Font.Bold = true;
        ws.Cell(totalsRow, 4).Value = (double)totalBorrowed;
        ws.Cell(totalsRow, 4).Style.Font.Bold = true;
        ws.Cell(totalsRow, 4).Style.NumberFormat.Format = "#,##0.00";
        ws.Cell(totalsRow, 6).Value = (double)totalWithInterest;
        ws.Cell(totalsRow, 6).Style.Font.Bold = true;
        ws.Cell(totalsRow, 6).Style.NumberFormat.Format = "#,##0.00";
        ws.Cell(totalsRow, 7).Value = (double)totalPaid;
        ws.Cell(totalsRow, 7).Style.Font.Bold = true;
        ws.Cell(totalsRow, 7).Style.NumberFormat.Format = "#,##0.00";
        ws.Cell(totalsRow, 8).Value = (double)totalOutstanding;
        ws.Cell(totalsRow, 8).Style.Font.Bold = true;
        ws.Cell(totalsRow, 8).Style.NumberFormat.Format = "#,##0.00";

        ws.Columns().AdjustToContents();

        using var stream = new MemoryStream();
        workbook.SaveAs(stream);
        return stream.ToArray();
    }

    // ───────────────────── Inventory Report ─────────────────────

    public async Task<byte[]> GenerateInventoryReportAsync(string format, DateTime? from = null, DateTime? to = null)
    {
        var startDate = from ?? DateTime.UtcNow.AddMonths(-1);
        var endDate = to ?? DateTime.UtcNow;

        var transactions = await _db.Transactions
            .Include(t => t.Seller)
            .Where(t => t.Date >= startDate && t.Date <= endDate)
            .OrderBy(t => t.Date)
            .ToListAsync();

        var dailySummary = transactions
            .GroupBy(t => t.Date.Date)
            .Select(g => new InventoryRow(
                g.Key, g.Sum(t => t.NumberOfSacks), g.Sum(t => t.GrossWeightKg), g.Sum(t => t.TareWeight), g.Sum(t => t.WeightKg), g.Sum(t => t.TotalAmount), g.Count()))
            .OrderBy(r => r.Date)
            .ToList();

        var totalWeight = transactions.Sum(t => t.WeightKg);
        var totalAmount = transactions.Sum(t => t.TotalAmount);
        var totalCount = transactions.Count;
        var totalSacks = transactions.Sum(t => t.NumberOfSacks);

        return format.ToLowerInvariant() == "pdf"
            ? GenerateInventoryPdf(dailySummary, totalWeight, totalAmount, totalCount, totalSacks, from, to)
            : GenerateInventoryExcel(dailySummary, totalWeight, totalAmount, totalCount, totalSacks, from, to);
    }

    private record InventoryRow(DateTime Date, int TotalSacks, decimal TotalGrossKg, decimal TotalTareKg, decimal TotalWeightKg, decimal TotalAmount, int TransactionCount);

    private static byte[] GenerateInventoryPdf(
        List<InventoryRow> rows,
        decimal totalWeight, decimal totalAmount, int totalCount, int totalSacks,
        DateTime? from, DateTime? to)
    {
        var document = Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4.Landscape());
                page.Margin(30);
                page.DefaultTextStyle(x => x.FontSize(9));

                page.Header().Element(h => ComposeHeader(h, "Inventory Summary Report", from, to));

                page.Content().PaddingVertical(10).Column(col =>
                {
                    col.Item().PaddingBottom(8).Row(row =>
                    {
                        row.RelativeItem().Text($"Total Transactions: {totalCount}").Bold();
                        row.RelativeItem().Text($"Total Sacks: {totalSacks}").Bold();
                        row.RelativeItem().Text($"Total Weight: {totalWeight:N2} kg").Bold();
                        row.RelativeItem().Text($"Total Revenue: ₱{totalAmount:N2}").Bold();
                    });

                    col.Item().Table(table =>
                    {
                        table.ColumnsDefinition(cols =>
                        {
                            cols.ConstantColumn(30);
                            cols.RelativeColumn(2);
                            cols.RelativeColumn(1);
                            cols.RelativeColumn(1);
                            cols.RelativeColumn(1.5f);
                            cols.RelativeColumn(1.2f);
                            cols.RelativeColumn(1.5f);
                            cols.RelativeColumn(2);
                        });

                        table.Header(header =>
                        {
                            var style = TextStyle.Default.FontSize(8).Bold();
                            header.Cell().Background(Colors.Green.Lighten4).Padding(4).Text("#").Style(style);
                            header.Cell().Background(Colors.Green.Lighten4).Padding(4).Text("Date").Style(style);
                            header.Cell().Background(Colors.Green.Lighten4).Padding(4).AlignRight().Text("Transactions").Style(style);
                            header.Cell().Background(Colors.Green.Lighten4).Padding(4).AlignRight().Text("Sacks").Style(style);
                            header.Cell().Background(Colors.Green.Lighten4).Padding(4).AlignRight().Text("Gross (kg)").Style(style);
                            header.Cell().Background(Colors.Green.Lighten4).Padding(4).AlignRight().Text("Tare (kg)").Style(style);
                            header.Cell().Background(Colors.Green.Lighten4).Padding(4).AlignRight().Text("Net (kg)").Style(style);
                            header.Cell().Background(Colors.Green.Lighten4).Padding(4).AlignRight().Text("Revenue (₱)").Style(style);
                        });

                        for (var i = 0; i < rows.Count; i++)
                        {
                            var r = rows[i];
                            var bg = i % 2 == 0 ? Colors.White : Colors.Grey.Lighten4;

                            table.Cell().Background(bg).Padding(3).Text($"{i + 1}");
                            table.Cell().Background(bg).Padding(3).Text(r.Date.ToString("MM/dd/yy"));
                            table.Cell().Background(bg).Padding(3).AlignRight().Text($"{r.TransactionCount}");
                            table.Cell().Background(bg).Padding(3).AlignRight().Text($"{r.TotalSacks}");
                            table.Cell().Background(bg).Padding(3).AlignRight().Text($"{r.TotalGrossKg:N2}");
                            table.Cell().Background(bg).Padding(3).AlignRight().Text($"{r.TotalTareKg:N2}");
                            table.Cell().Background(bg).Padding(3).AlignRight().Text($"{r.TotalWeightKg:N2}").Bold();
                            table.Cell().Background(bg).Padding(3).AlignRight().Text($"₱{r.TotalAmount:N2}").Bold();
                        }
                    });
                });

                page.Footer().Element(ComposeFooter);
            });
        });

        using var stream = new MemoryStream();
        document.GeneratePdf(stream);
        return stream.ToArray();
    }

    private static byte[] GenerateInventoryExcel(
        List<InventoryRow> rows,
        decimal totalWeight, decimal totalAmount, int totalCount, int totalSacks,
        DateTime? from, DateTime? to)
    {
        using var workbook = new XLWorkbook();
        var ws = workbook.Worksheets.Add("Inventory");

        ws.Cell("A1").Value = "Inventory Summary Report";
        ws.Cell("A1").Style.Font.Bold = true;
        ws.Cell("A1").Style.Font.FontSize = 14;
        ws.Range("A1:H1").Merge();

        ws.Cell("A2").Value = FormatDateRange(from, to);
        ws.Range("A2:H2").Merge();
        ws.Cell("A2").Style.Font.Italic = true;

        var headerRow = 4;
        string[] headers = ["#", "Date", "Transactions", "Sacks", "Gross (kg)", "Tare (kg)", "Net Weight (kg)", "Revenue (₱)"];
        for (var i = 0; i < headers.Length; i++)
        {
            var cell = ws.Cell(headerRow, i + 1);
            cell.Value = headers[i];
            cell.Style.Font.Bold = true;
            cell.Style.Fill.BackgroundColor = XLColor.FromHtml("#86efac");
            cell.Style.Border.BottomBorder = XLBorderStyleValues.Thin;
        }

        for (var i = 0; i < rows.Count; i++)
        {
            var r = rows[i];
            var row = headerRow + 1 + i;
            ws.Cell(row, 1).Value = i + 1;
            ws.Cell(row, 2).Value = r.Date.ToString("MM/dd/yy");
            ws.Cell(row, 3).Value = r.TransactionCount;
            ws.Cell(row, 4).Value = r.TotalSacks;
            ws.Cell(row, 5).Value = (double)r.TotalGrossKg;
            ws.Cell(row, 5).Style.NumberFormat.Format = "#,##0.00";
            ws.Cell(row, 6).Value = (double)r.TotalTareKg;
            ws.Cell(row, 6).Style.NumberFormat.Format = "#,##0.00";
            ws.Cell(row, 7).Value = (double)r.TotalWeightKg;
            ws.Cell(row, 7).Style.NumberFormat.Format = "#,##0.00";
            ws.Cell(row, 8).Value = (double)r.TotalAmount;
            ws.Cell(row, 8).Style.NumberFormat.Format = "#,##0.00";
        }

        var totalsRow = headerRow + 1 + rows.Count;
        ws.Cell(totalsRow, 1).Value = "TOTAL";
        ws.Cell(totalsRow, 1).Style.Font.Bold = true;
        ws.Cell(totalsRow, 3).Value = totalCount;
        ws.Cell(totalsRow, 3).Style.Font.Bold = true;
        ws.Cell(totalsRow, 4).Value = totalSacks;
        ws.Cell(totalsRow, 4).Style.Font.Bold = true;
        ws.Cell(totalsRow, 5).Value = (double)rows.Sum(r => r.TotalGrossKg);
        ws.Cell(totalsRow, 5).Style.Font.Bold = true;
        ws.Cell(totalsRow, 5).Style.NumberFormat.Format = "#,##0.00";
        ws.Cell(totalsRow, 6).Value = (double)rows.Sum(r => r.TotalTareKg);
        ws.Cell(totalsRow, 6).Style.Font.Bold = true;
        ws.Cell(totalsRow, 6).Style.NumberFormat.Format = "#,##0.00";
        ws.Cell(totalsRow, 7).Value = (double)totalWeight;
        ws.Cell(totalsRow, 7).Style.Font.Bold = true;
        ws.Cell(totalsRow, 7).Style.NumberFormat.Format = "#,##0.00";
        ws.Cell(totalsRow, 8).Value = (double)totalAmount;
        ws.Cell(totalsRow, 8).Style.Font.Bold = true;
        ws.Cell(totalsRow, 8).Style.NumberFormat.Format = "#,##0.00";

        ws.Columns().AdjustToContents();

        using var stream = new MemoryStream();
        workbook.SaveAs(stream);
        return stream.ToArray();
    }

    // ───────────────────── Shared Helpers ─────────────────────

    private static void ComposeHeader(IContainer container, string title, DateTime? from, DateTime? to)
    {
        container.Column(col =>
        {
            col.Item().Row(row =>
            {
                row.RelativeItem().Column(left =>
                {
                    left.Item().Text("🥥 Copra Digital Logbook").FontSize(14).Bold().FontColor(Colors.Indigo.Medium);
                    left.Item().Text(title).FontSize(11).SemiBold();
                });
                row.ConstantItem(200).AlignRight().Column(right =>
                {
                    right.Item().Text($"Generated: {DateTime.Now:MM/dd/yy HH:mm}").FontSize(8);
                    right.Item().Text(FormatDateRange(from, to)).FontSize(8);
                });
            });
            col.Item().PaddingTop(6).LineHorizontal(1).LineColor(Colors.Grey.Lighten2);
        });
    }

    private static void ComposeFooter(IContainer container)
    {
        container.AlignCenter().Text(text =>
        {
            text.Span("Page ");
            text.CurrentPageNumber();
            text.Span(" of ");
            text.TotalPages();
        });
    }

    private static string FormatDateRange(DateTime? from, DateTime? to)
    {
        if (from.HasValue && to.HasValue)
            return $"Period: {from.Value:MM/dd/yy} — {to.Value:MM/dd/yy}";
        if (from.HasValue)
            return $"From: {from.Value:MM/dd/yy}";
        if (to.HasValue)
            return $"Up to: {to.Value:MM/dd/yy}";
        return "Period: All Time";
    }
}
