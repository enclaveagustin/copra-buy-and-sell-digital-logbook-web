using CopraLogbook.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CopraLogbook.Infrastructure.Data.Configurations;

public class PriceHistoryConfiguration : IEntityTypeConfiguration<PriceHistory>
{
    public void Configure(EntityTypeBuilder<PriceHistory> builder)
    {
        builder.HasKey(p => p.Id);
        builder.Property(p => p.PricePerKg).HasColumnType("decimal(18,2)").IsRequired();
        builder.HasIndex(p => p.EffectiveDate).IsUnique();
        builder.Property(p => p.Notes).HasMaxLength(500);

        builder.HasOne(p => p.SetByUser)
            .WithMany(u => u.SetPrices)
            .HasForeignKey(p => p.SetBy)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
