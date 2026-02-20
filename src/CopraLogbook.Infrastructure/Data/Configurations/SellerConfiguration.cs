using CopraLogbook.Domain.Entities;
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

        builder.HasOne(s => s.CreatedByUser)
            .WithMany(u => u.CreatedSellers)
            .HasForeignKey(s => s.CreatedBy)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
