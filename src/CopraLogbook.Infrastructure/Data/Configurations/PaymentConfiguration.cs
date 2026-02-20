using CopraLogbook.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CopraLogbook.Infrastructure.Data.Configurations;

public class PaymentConfiguration : IEntityTypeConfiguration<Payment>
{
    public void Configure(EntityTypeBuilder<Payment> builder)
    {
        builder.HasKey(p => p.Id);
        builder.Property(p => p.AmountPaid).HasColumnType("decimal(18,2)").IsRequired();
        builder.Property(p => p.BalanceRemaining).HasColumnType("decimal(18,2)").IsRequired();
        builder.HasIndex(p => p.CreditId);
        builder.HasIndex(p => p.PaymentDate);

        builder.HasOne(p => p.Credit)
            .WithMany(c => c.Payments)
            .HasForeignKey(p => p.CreditId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(p => p.CreatedByUser)
            .WithMany(u => u.CreatedPayments)
            .HasForeignKey(p => p.CreatedBy)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
