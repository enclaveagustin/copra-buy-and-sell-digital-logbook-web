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
        builder.HasIndex(c => c.TransactionId).IsUnique();
        builder.HasIndex(c => c.Status);

        builder.HasOne(c => c.Transaction)
            .WithOne(t => t.Credit)
            .HasForeignKey<Credit>(c => c.TransactionId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(c => c.CreatedByUser)
            .WithMany(u => u.CreatedCredits)
            .HasForeignKey(c => c.CreatedBy)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
