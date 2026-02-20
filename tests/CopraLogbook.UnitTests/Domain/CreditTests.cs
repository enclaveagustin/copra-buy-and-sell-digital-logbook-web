using CopraLogbook.Domain.Entities;
using CopraLogbook.Domain.Enums;

namespace CopraLogbook.UnitTests.Domain;

public class CreditTests
{
    [Fact]
    public void ComputeInterest_ShouldCalculate10Percent()
    {
        // Arrange
        var credit = new Credit { AmountBorrowed = 1000m };

        // Act
        credit.ComputeInterest();

        // Assert
        Assert.Equal(0.10m, credit.InterestRate);
        Assert.Equal(100m, credit.InterestAmount);
        Assert.Equal(1100m, credit.TotalWithInterest);
    }

    [Fact]
    public void ComputeInterest_ZeroAmount_ShouldReturnZero()
    {
        var credit = new Credit { AmountBorrowed = 0m };

        credit.ComputeInterest();

        Assert.Equal(0m, credit.InterestAmount);
        Assert.Equal(0m, credit.TotalWithInterest);
    }

    [Fact]
    public void ComputeInterest_ShouldRoundToTwoDecimals()
    {
        var credit = new Credit { AmountBorrowed = 333.33m };

        credit.ComputeInterest();

        Assert.Equal(33.33m, credit.InterestAmount);
        Assert.Equal(366.66m, credit.TotalWithInterest);
    }

    [Fact]
    public void ComputeInterest_LargeAmount_ShouldBeAccurate()
    {
        var credit = new Credit { AmountBorrowed = 50000m };

        credit.ComputeInterest();

        Assert.Equal(5000m, credit.InterestAmount);
        Assert.Equal(55000m, credit.TotalWithInterest);
    }

    [Fact]
    public void NewCredit_DefaultStatus_ShouldBeUnpaid()
    {
        var credit = new Credit();

        Assert.Equal(CreditStatus.Unpaid, credit.Status);
    }

    [Fact]
    public void NewCredit_InterestRate_ShouldDefault010()
    {
        var credit = new Credit();

        Assert.Equal(0.10m, credit.InterestRate);
    }
}
