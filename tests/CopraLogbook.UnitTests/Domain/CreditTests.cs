using CopraLogbook.Domain.Entities;
using CopraLogbook.Domain.Enums;

namespace CopraLogbook.UnitTests.Domain;

public class CreditTests
{
    [Fact]
    public void ComputeInterest_GracePeriod_ShouldBeZero()
    {
        // Arrange — DateIssued is "now", so months elapsed = 0 → grace period, 0%
        var credit = new Credit { AmountBorrowed = 1000m, DateIssued = DateTime.UtcNow };

        // Act
        credit.ComputeInterest(DateTime.UtcNow);

        // Assert
        Assert.Equal(0m, credit.InterestRate);
        Assert.Equal(0m, credit.InterestAmount);
        Assert.Equal(1000m, credit.TotalWithInterest);
    }

    [Fact]
    public void ComputeInterest_Within8Months_ShouldCalculate10Percent()
    {
        // Arrange — DateIssued is 2 months ago → 10%
        var credit = new Credit { AmountBorrowed = 1000m, DateIssued = DateTime.UtcNow.AddMonths(-2) };

        // Act
        credit.ComputeInterest(DateTime.UtcNow);

        // Assert
        Assert.Equal(0.10m, credit.InterestRate);
        Assert.Equal(100m, credit.InterestAmount);
        Assert.Equal(1100m, credit.TotalWithInterest);
    }

    [Fact]
    public void ComputeInterest_Beyond8Months_ShouldCalculate20Percent()
    {
        // Arrange — DateIssued 12 months ago → 20%
        var credit = new Credit { AmountBorrowed = 1000m, DateIssued = DateTime.UtcNow.AddMonths(-12) };

        credit.ComputeInterest(DateTime.UtcNow);

        Assert.Equal(0.20m, credit.InterestRate);
        Assert.Equal(200m, credit.InterestAmount);
        Assert.Equal(1200m, credit.TotalWithInterest);
    }

    [Fact]
    public void ComputeInterest_Exactly8Months_ShouldBe10Percent()
    {
        var credit = new Credit { AmountBorrowed = 1000m, DateIssued = DateTime.UtcNow.AddMonths(-8) };

        credit.ComputeInterest(DateTime.UtcNow);

        Assert.Equal(0.10m, credit.InterestRate);
        Assert.Equal(100m, credit.InterestAmount);
    }

    [Fact]
    public void ComputeInterest_9Months_ShouldBe20Percent()
    {
        var credit = new Credit { AmountBorrowed = 1000m, DateIssued = DateTime.UtcNow.AddMonths(-9) };

        credit.ComputeInterest(DateTime.UtcNow);

        Assert.Equal(0.20m, credit.InterestRate);
        Assert.Equal(200m, credit.InterestAmount);
    }

    [Fact]
    public void ComputeInterest_ZeroAmount_ShouldReturnZero()
    {
        var credit = new Credit { AmountBorrowed = 0m, DateIssued = DateTime.UtcNow.AddMonths(-2) };

        credit.ComputeInterest(DateTime.UtcNow);

        Assert.Equal(0m, credit.InterestAmount);
        Assert.Equal(0m, credit.TotalWithInterest);
    }

    [Fact]
    public void ComputeInterest_ShouldRoundToTwoDecimals()
    {
        var credit = new Credit { AmountBorrowed = 333.33m, DateIssued = DateTime.UtcNow.AddMonths(-2) };

        credit.ComputeInterest(DateTime.UtcNow);

        Assert.Equal(33.33m, credit.InterestAmount);
        Assert.Equal(366.66m, credit.TotalWithInterest);
    }

    [Fact]
    public void ComputeInterest_LargeAmount_ShouldBeAccurate()
    {
        var credit = new Credit { AmountBorrowed = 50000m, DateIssued = DateTime.UtcNow.AddMonths(-2) };

        credit.ComputeInterest(DateTime.UtcNow);

        Assert.Equal(5000m, credit.InterestAmount);
        Assert.Equal(55000m, credit.TotalWithInterest);
    }

    [Fact]
    public void GetMonthsElapsed_ShouldReturnCorrectMonths()
    {
        var start = new DateTime(2025, 1, 15);
        Assert.Equal(0, Credit.GetMonthsElapsed(start, new DateTime(2025, 1, 20)));
        Assert.Equal(1, Credit.GetMonthsElapsed(start, new DateTime(2025, 2, 15)));
        Assert.Equal(8, Credit.GetMonthsElapsed(start, new DateTime(2025, 9, 15)));
        Assert.Equal(12, Credit.GetMonthsElapsed(start, new DateTime(2026, 1, 15)));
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
