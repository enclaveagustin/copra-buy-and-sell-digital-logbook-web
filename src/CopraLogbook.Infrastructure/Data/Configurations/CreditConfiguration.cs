using CopraLogbook.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CopraLogbook.Infrastructure.Data.Configurations;

public class CreditConfiguration : IEntityTypeConfiguration<Credit>
{
    public void Configure(EntityTypeBuilder<Credit> builder)
    {
        builder.HasKey(c => c.Id);
        builder.Property(c => c.AmountBorrowed).HasColumnType("decimal(18,2)").IsRequired();
        builder.Property(c => c.InterestRate).HasColumnType("decimal(5,4)").IsRequired();
        builder.Property(c => c.InterestAmount).HasColumnType("decimal(18,2)").IsRequired();
        builder.Property(c => c.TotalWithInterest).HasColumnType("decimal(18,2)").IsRequired();
        builder.Property(c => c.Status).HasConversion<int>();
        builder.Property(c => c.DateIssued).IsRequired();
        builder.Property(c => c.IsFinancing).HasDefaultValue(false);
        
        // TransactionId is nullable for standalone financing loans
        builder.HasIndex(c => c.TransactionId).IsUnique().HasFilter("[TransactionId] IS NOT NULL");
        builder.HasIndex(c => c.SellerId);
        builder.HasIndex(c => c.Status);
        builder.HasIndex(c => c.IsFinancing);
        builder.HasIndex(c => c.DateIssued);

        builder.HasOne(c => c.Seller)
            .WithMany(s => s.Credits)
            .HasForeignKey(c => c.SellerId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(c => c.Transaction)
            .WithOne(t => t.Credit)
            .HasForeignKey<Credit>(c => c.TransactionId)
            .IsRequired(false)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(c => c.CreatedByUser)
            .WithMany(u => u.CreatedCredits)
            .HasForeignKey(c => c.CreatedBy)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
