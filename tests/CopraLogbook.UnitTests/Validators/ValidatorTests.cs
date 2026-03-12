using CopraLogbook.Application.DTOs;
using CopraLogbook.Application.Validators;

namespace CopraLogbook.UnitTests.Validators;

public class LoginRequestValidatorTests
{
    private readonly LoginRequestValidator _validator = new();

    [Fact]
    public void Valid_Login_ShouldPass()
    {
        var result = _validator.Validate(new LoginRequest("admin", "Admin123!"));
        Assert.True(result.IsValid);
    }

    [Fact]
    public void Empty_Username_ShouldFail()
    {
        var result = _validator.Validate(new LoginRequest("", "Admin123!"));
        Assert.False(result.IsValid);
        Assert.Contains(result.Errors, e => e.PropertyName == "Username");
    }

    [Fact]
    public void Short_Password_ShouldFail()
    {
        var result = _validator.Validate(new LoginRequest("admin", "short"));
        Assert.False(result.IsValid);
        Assert.Contains(result.Errors, e => e.PropertyName == "Password");
    }

    [Fact]
    public void Empty_Password_ShouldFail()
    {
        var result = _validator.Validate(new LoginRequest("admin", ""));
        Assert.False(result.IsValid);
    }
}

public class CreateUserRequestValidatorTests
{
    private readonly CreateUserRequestValidator _validator = new();

    [Fact]
    public void Valid_User_ShouldPass()
    {
        var result = _validator.Validate(new CreateUserRequest("john", "Password1!", "John Doe", "Admin"));
        Assert.True(result.IsValid);
    }

    [Fact]
    public void Invalid_Role_ShouldFail()
    {
        var result = _validator.Validate(new CreateUserRequest("john", "Password1!", "John", "SuperAdmin"));
        Assert.False(result.IsValid);
        Assert.Contains(result.Errors, e => e.PropertyName == "Role");
    }

    [Theory]
    [InlineData("Admin")]
    [InlineData("Cashier")]
    public void Valid_Roles_ShouldPass(string role)
    {
        var result = _validator.Validate(new CreateUserRequest("user1", "Password1!", "Test User", role));
        Assert.True(result.IsValid);
    }
}

public class CreateSellerRequestValidatorTests
{
    private readonly CreateSellerRequestValidator _validator = new();

    [Fact]
    public void Valid_Seller_ShouldPass()
    {
        var result = _validator.Validate(new CreateSellerRequest("Juan dela Cruz", "Manila", "09171234567"));
        Assert.True(result.IsValid);
    }

    [Fact]
    public void Empty_FullName_ShouldFail()
    {
        var result = _validator.Validate(new CreateSellerRequest("", "Manila", "09171234567"));
        Assert.False(result.IsValid);
        Assert.Contains(result.Errors, e => e.PropertyName == "FullName");
    }

    [Fact]
    public void Null_Optional_Fields_ShouldPass()
    {
        var result = _validator.Validate(new CreateSellerRequest("Juan dela Cruz", null, null));
        Assert.True(result.IsValid);
    }
}

public class CreateTransactionRequestValidatorTests
{
    private readonly CreateTransactionRequestValidator _validator = new();

    private static List<SackEntry> ValidSackEntries() => [new(4, 100m)];

    [Fact]
    public void Valid_Transaction_ShouldPass()
    {
        var result = _validator.Validate(new CreateTransactionRequest(Guid.NewGuid(), DateTime.UtcNow, ValidSackEntries(), false, null));
        Assert.True(result.IsValid);
    }

    [Fact]
    public void Empty_SackEntries_ShouldFail()
    {
        var result = _validator.Validate(new CreateTransactionRequest(Guid.NewGuid(), DateTime.UtcNow, [], false, null));
        Assert.False(result.IsValid);
        Assert.Contains(result.Errors, e => e.PropertyName == "SackEntries");
    }

    [Fact]
    public void SackEntry_ZeroWeight_ShouldFail()
    {
        var result = _validator.Validate(new CreateTransactionRequest(Guid.NewGuid(), DateTime.UtcNow, [new(1, 0m)], false, null));
        Assert.False(result.IsValid);
    }

    [Fact]
    public void HasCredit_WithZeroCreditAmount_ShouldFail()
    {
        var result = _validator.Validate(new CreateTransactionRequest(Guid.NewGuid(), DateTime.UtcNow, ValidSackEntries(), true, 0m));
        Assert.False(result.IsValid);
        Assert.Contains(result.Errors, e => e.PropertyName == "CreditAmount");
    }

    [Fact]
    public void HasCredit_WithValidCreditAmount_ShouldPass()
    {
        var result = _validator.Validate(new CreateTransactionRequest(Guid.NewGuid(), DateTime.UtcNow, ValidSackEntries(), true, 500m));
        Assert.True(result.IsValid);
    }
}

public class CreateCreditRequestValidatorTests
{
    private readonly CreateCreditRequestValidator _validator = new();

    [Fact]
    public void Valid_Credit_ShouldPass()
    {
        var result = _validator.Validate(new CreateCreditRequest(Guid.NewGuid(), Guid.NewGuid(), DateTime.UtcNow, 1000m, "test", false));
        Assert.True(result.IsValid);
    }

    [Fact]
    public void Zero_AmountBorrowed_ShouldFail()
    {
        var result = _validator.Validate(new CreateCreditRequest(Guid.NewGuid(), Guid.NewGuid(), DateTime.UtcNow, 0m, null, false));
        Assert.False(result.IsValid);
    }

    [Fact]
    public void Empty_SellerId_ShouldFail()
    {
        var result = _validator.Validate(new CreateCreditRequest(Guid.Empty, Guid.NewGuid(), DateTime.UtcNow, 1000m, null, false));
        Assert.False(result.IsValid);
    }
}

public class CreatePaymentRequestValidatorTests
{
    private readonly CreatePaymentRequestValidator _validator = new();

    [Fact]
    public void Valid_Payment_ShouldPass()
    {
        var result = _validator.Validate(new CreatePaymentRequest(Guid.NewGuid(), DateTime.UtcNow, 500m));
        Assert.True(result.IsValid);
    }

    [Fact]
    public void Zero_Amount_ShouldFail()
    {
        var result = _validator.Validate(new CreatePaymentRequest(Guid.NewGuid(), DateTime.UtcNow, 0m));
        Assert.False(result.IsValid);
    }

    [Fact]
    public void Negative_Amount_ShouldFail()
    {
        var result = _validator.Validate(new CreatePaymentRequest(Guid.NewGuid(), DateTime.UtcNow, -100m));
        Assert.False(result.IsValid);
    }
}

public class SetPriceRequestValidatorTests
{
    private readonly SetPriceRequestValidator _validator = new();

    [Fact]
    public void Valid_Price_ShouldPass()
    {
        var result = _validator.Validate(new SetPriceRequest(DateTime.UtcNow, 25.50m, "Market price"));
        Assert.True(result.IsValid);
    }

    [Fact]
    public void Zero_Price_ShouldFail()
    {
        var result = _validator.Validate(new SetPriceRequest(DateTime.UtcNow, 0m, null));
        Assert.False(result.IsValid);
    }

    [Fact]
    public void LongNotes_ShouldFail()
    {
        var result = _validator.Validate(new SetPriceRequest(DateTime.UtcNow, 25m, new string('x', 501)));
        Assert.False(result.IsValid);
    }
}
