using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace CopraLogbook.IntegrationTests;

public class PaymentsApiTests : IClassFixture<TestWebApplicationFactory>
{
    private readonly HttpClient _client;

    public PaymentsApiTests(TestWebApplicationFactory factory)
    {
        _client = factory.CreateClient();
    }

    private async Task AuthenticateAsync()
    {
        var response = await _client.PostAsJsonAsync("/api/auth/login", new
        {
            username = "admin",
            password = "Admin@123"
        });
        var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var token = json.RootElement.GetProperty("accessToken").GetString()!;
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
    }

    private async Task<string> SetupCreditChain()
    {
        // Set price
        await _client.PostAsJsonAsync("/api/pricehistory", new
        {
            effectiveDate = "2026-01-01",
            pricePerKg = 20.0,
            notes = "Test"
        });

        // Create seller
        var sellerRes = await _client.PostAsJsonAsync("/api/sellers", new
        {
            fullName = "Payment Seller",
            address = "Davao"
        });
        var sellerJson = JsonDocument.Parse(await sellerRes.Content.ReadAsStringAsync());
        var sellerId = sellerJson.RootElement.GetProperty("id").GetString()!;

        // Create transaction with credit
        var txRes = await _client.PostAsJsonAsync("/api/transactions", new
        {
            sellerId,
            date = "2026-03-01",
            sackEntries = new[] { new { sacks = 4, weightKg = 100.0 } },
            hasCredit = true,
            creditAmount = 1000
        });
        var txJson = JsonDocument.Parse(await txRes.Content.ReadAsStringAsync());

        // Get credits and find the credit for this transaction
        var creditsRes = await _client.GetAsync("/api/credits?page=1&pageSize=100");
        var creditsJson = JsonDocument.Parse(await creditsRes.Content.ReadAsStringAsync());
        var items = creditsJson.RootElement.GetProperty("items");

        // Return the last credit's ID
        var lastCredit = items[items.GetArrayLength() - 1];
        return lastCredit.GetProperty("id").GetString()!;
    }

    [Fact]
    public async Task RecordPayment_ShouldReturn201()
    {
        await AuthenticateAsync();
        var creditId = await SetupCreditChain();

        var response = await _client.PostAsJsonAsync("/api/payments", new
        {
            creditId,
            paymentDate = "2026-03-10",
            amountPaid = 500
        });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(500m, json.RootElement.GetProperty("amountPaid").GetDecimal());
    }

    [Fact]
    public async Task GetPaymentsByCredit_ShouldReturnPaged()
    {
        await AuthenticateAsync();
        var creditId = await SetupCreditChain();

        // Record a payment first
        await _client.PostAsJsonAsync("/api/payments", new
        {
            creditId,
            paymentDate = "2026-03-10",
            amountPaid = 200
        });

        var response = await _client.GetAsync($"/api/payments/by-credit/{creditId}?page=1&pageSize=10");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var items = json.RootElement.GetProperty("items");
        Assert.True(items.GetArrayLength() >= 1);
    }

    [Fact]
    public async Task RecordPayment_WithoutAuth_ShouldReturn401()
    {
        var response = await _client.PostAsJsonAsync("/api/payments", new
        {
            creditId = Guid.NewGuid(),
            paymentDate = "2026-03-10",
            amountPaid = 100
        });
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }
}
