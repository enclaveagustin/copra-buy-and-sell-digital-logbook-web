using CopraLogbook.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CopraLogbook.Infrastructure.Data.Configurations;

public class TransactionConfiguration : IEntityTypeConfiguration<Transaction>
{
    public void Configure(EntityTypeBuilder<Transaction> builder)
    {
        builder.HasKey(t => t.Id);
        builder.Property(t => t.WeightKg).HasColumnType("decimal(18,4)").IsRequired();
        builder.Property(t => t.PricePerKg).HasColumnType("decimal(18,2)").IsRequired();
        builder.Property(t => t.TotalAmount).HasColumnType("decimal(18,2)").IsRequired();
        builder.Property(t => t.GrossWeightKg).HasColumnType("decimal(18,4)");
        builder.Property(t => t.TareWeight).HasColumnType("decimal(18,4)");
        builder.Property(t => t.SackWeights).HasMaxLength(4000);
        builder.Property(t => t.SignaturePath).HasMaxLength(500);
        builder.HasIndex(t => t.SellerId);
        builder.HasIndex(t => t.Date);

        builder.HasOne(t => t.Seller)
            .WithMany(s => s.Transactions)
            .HasForeignKey(t => t.SellerId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(t => t.CreatedByUser)
            .WithMany(u => u.CreatedTransactions)
            .HasForeignKey(t => t.CreatedBy)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
