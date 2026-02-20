using CopraLogbook.Domain.Entities;
using CopraLogbook.Domain.Enums;

namespace CopraLogbook.UnitTests.Domain;

public class EntityDefaultsTests
{
    [Fact]
    public void BaseEntity_NewInstance_ShouldHaveDefaults()
    {
        var seller = new Seller();

        Assert.NotEqual(Guid.Empty, seller.Id);
        Assert.False(seller.IsDeleted);
        Assert.Null(seller.UpdatedAt);
        Assert.Null(seller.CreatedBy);
    }

    [Fact]
    public void Transaction_Defaults_ShouldNotHaveCredit()
    {
        var transaction = new Transaction();

        Assert.False(transaction.HasCredit);
        Assert.Null(transaction.SignaturePath);
    }

    [Fact]
    public void User_Defaults_ShouldBeCashierAndNotLocked()
    {
        var user = new User();

        Assert.Equal(UserRole.Cashier, user.Role);
        Assert.False(user.IsLocked);
        Assert.Equal(0, user.FailedLoginAttempts);
        Assert.Null(user.LockoutEnd);
    }

    [Fact]
    public void Payment_ShouldHaveRequiredProperties()
    {
        var payment = new Payment
        {
            CreditId = Guid.NewGuid(),
            PaymentDate = DateTime.UtcNow,
            AmountPaid = 500m,
            BalanceRemaining = 100m,
        };

        Assert.True(payment.AmountPaid > 0);
        Assert.NotEqual(Guid.Empty, payment.CreditId);
    }

    [Fact]
    public void PriceHistory_ShouldStoreValues()
    {
        var ph = new PriceHistory
        {
            EffectiveDate = new DateTime(2026, 1, 15),
            PricePerKg = 25.50m,
            Notes = "Market adjustment",
            SetBy = Guid.NewGuid()
        };

        Assert.Equal(25.50m, ph.PricePerKg);
        Assert.Equal("Market adjustment", ph.Notes);
    }

    [Fact]
    public void Seller_ShouldInitializeCollections()
    {
        var seller = new Seller();

        Assert.NotNull(seller.Transactions);
        Assert.Empty(seller.Transactions);
    }
}
