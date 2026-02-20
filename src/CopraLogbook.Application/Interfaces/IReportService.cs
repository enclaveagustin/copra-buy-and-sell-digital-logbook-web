namespace CopraLogbook.Application.Interfaces;

public interface IReportService
{
    /// <summary>Generate a Transaction Summary report.</summary>
    Task<byte[]> GenerateTransactionReportAsync(string format, DateTime? from = null, DateTime? to = null);

    /// <summary>Generate a Credit / Utang report.</summary>
    Task<byte[]> GenerateCreditReportAsync(string format, DateTime? from = null, DateTime? to = null);

    /// <summary>Generate an Inventory Summary report.</summary>
    Task<byte[]> GenerateInventoryReportAsync(string format, DateTime? from = null, DateTime? to = null);
}
