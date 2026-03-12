using CopraLogbook.Application.DTOs;
using FluentValidation;

namespace CopraLogbook.Application.Validators;

public class LoginRequestValidator : AbstractValidator<LoginRequest>
{
    public LoginRequestValidator()
    {
        RuleFor(x => x.Username).NotEmpty().MaximumLength(50);
        RuleFor(x => x.Password).NotEmpty().MinimumLength(8).MaximumLength(128);
    }
}

public class CreateUserRequestValidator : AbstractValidator<CreateUserRequest>
{
    public CreateUserRequestValidator()
    {
        RuleFor(x => x.Username).NotEmpty().MaximumLength(50);
        RuleFor(x => x.Password).NotEmpty().MinimumLength(8).MaximumLength(128)
            .Matches(@"[A-Z]").WithMessage("Password must contain at least one uppercase letter.")
            .Matches(@"[a-z]").WithMessage("Password must contain at least one lowercase letter.")
            .Matches(@"[0-9]").WithMessage("Password must contain at least one digit.")
            .Matches(@"[^a-zA-Z0-9]").WithMessage("Password must contain at least one special character.");
        RuleFor(x => x.FullName).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Role).NotEmpty().Must(r => r == "Admin" || r == "Cashier")
            .WithMessage("Role must be 'Admin' or 'Cashier'.");
    }
}

public class CreateSellerRequestValidator : AbstractValidator<CreateSellerRequest>
{
    public CreateSellerRequestValidator()
    {
        RuleFor(x => x.FullName).NotEmpty().MaximumLength(150);
        RuleFor(x => x.Address).MaximumLength(300);
        RuleFor(x => x.ContactNumber).MaximumLength(20);
        RuleFor(x => x.Type).Must(t => t == "Seller" || t == "Koprasero" || t == "Partidaryo")
            .WithMessage("Type must be 'Seller', 'Koprasero', or 'Partidaryo'.");
        RuleFor(x => x.LogbookPageNumber).MaximumLength(20);
    }
}

public class UpdateSellerRequestValidator : AbstractValidator<UpdateSellerRequest>
{
    public UpdateSellerRequestValidator()
    {
        RuleFor(x => x.FullName).NotEmpty().MaximumLength(150);
        RuleFor(x => x.Address).MaximumLength(300);
        RuleFor(x => x.ContactNumber).MaximumLength(20);
        RuleFor(x => x.Type).Must(t => t == "Seller" || t == "Koprasero" || t == "Partidaryo")
            .WithMessage("Type must be 'Seller', 'Koprasero', or 'Partidaryo'.");
        RuleFor(x => x.LogbookPageNumber).MaximumLength(20);
    }
}

public class CreateTransactionRequestValidator : AbstractValidator<CreateTransactionRequest>
{
    public CreateTransactionRequestValidator()
    {
        RuleFor(x => x.SellerId).NotEmpty();
        RuleFor(x => x.Date).NotEmpty();
        RuleFor(x => x.SackEntries).NotEmpty().WithMessage("At least one sack entry is required.");
        RuleForEach(x => x.SackEntries).ChildRules(entry =>
        {
            entry.RuleFor(e => e.Sacks).GreaterThan(0).WithMessage("Number of sacks must be greater than 0.");
            entry.RuleFor(e => e.WeightKg).GreaterThan(0).WithMessage("Weight must be greater than 0.");
        });
        RuleFor(x => x.CreditAmount)
            .GreaterThan(0).When(x => x.HasCredit)
            .WithMessage("Credit amount must be greater than 0 when HasCredit is true.");
    }
}

public class CreateCreditRequestValidator : AbstractValidator<CreateCreditRequest>
{
    public CreateCreditRequestValidator()
    {
        RuleFor(x => x.SellerId).NotEmpty();
        RuleFor(x => x.DateIssued).NotEmpty();
        RuleFor(x => x.AmountBorrowed).GreaterThan(0).WithMessage("Amount borrowed must be greater than 0.");
    }
}

public class CreateFinancingRequestValidator : AbstractValidator<CreateFinancingRequest>
{
    public CreateFinancingRequestValidator()
    {
        RuleFor(x => x.SellerId).NotEmpty();
        RuleFor(x => x.DateIssued).NotEmpty();
        RuleFor(x => x.AmountBorrowed).GreaterThan(0).WithMessage("Amount borrowed must be greater than 0.");
    }
}

public class CreatePaymentRequestValidator : AbstractValidator<CreatePaymentRequest>
{
    public CreatePaymentRequestValidator()
    {
        RuleFor(x => x.CreditId).NotEmpty();
        RuleFor(x => x.PaymentDate).NotEmpty();
        RuleFor(x => x.AmountPaid).GreaterThan(0).WithMessage("Payment amount must be greater than 0.");
    }
}

public class SetPriceRequestValidator : AbstractValidator<SetPriceRequest>
{
    public SetPriceRequestValidator()
    {
        RuleFor(x => x.EffectiveDate).NotEmpty();
        RuleFor(x => x.PricePerKg).GreaterThan(0).WithMessage("Price per kg must be greater than 0.");
        RuleFor(x => x.Notes).MaximumLength(500);
    }
}
