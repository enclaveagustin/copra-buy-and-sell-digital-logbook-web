using CopraLogbook.Domain.Entities;
using CopraLogbook.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CopraLogbook.Infrastructure.Data.Configurations;

public class SellerConfiguration : IEntityTypeConfiguration<Seller>
{
    public void Configure(EntityTypeBuilder<Seller> builder)
    {
        builder.HasKey(s => s.Id);
        builder.Property(s => s.FullName).IsRequired().HasMaxLength(150);
        builder.HasIndex(s => s.FullName);
        builder.Property(s => s.Address).HasMaxLength(300);
        builder.Property(s => s.ContactNumber).HasMaxLength(20);
        builder.Property(s => s.Type).HasConversion<int>().HasDefaultValue(SellerType.Seller);
        builder.Property(s => s.LogbookPageNumber).HasMaxLength(20);
        builder.Property(s => s.AreaName).HasMaxLength(100);
        builder.HasIndex(s => s.Type);

        // Koprasero member hierarchy (self-referencing)
        builder.HasOne(s => s.ParentSeller)
            .WithMany(s => s.Members)
            .HasForeignKey(s => s.ParentSellerId)
            .IsRequired(false)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasIndex(s => s.ParentSellerId);

        builder.HasOne(s => s.CreatedByUser)
            .WithMany(u => u.CreatedSellers)
            .HasForeignKey(s => s.CreatedBy)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
