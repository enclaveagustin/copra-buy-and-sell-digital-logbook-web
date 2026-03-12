using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace CopraLogbook.IntegrationTests;

public class TransactionsApiTests : IClassFixture<TestWebApplicationFactory>
{
    private readonly HttpClient _client;

    public TransactionsApiTests(TestWebApplicationFactory factory)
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

    private async Task<string> CreateSellerAsync()
    {
        var res = await _client.PostAsJsonAsync("/api/sellers", new
        {
            fullName = "Test Seller",
            address = "Manila"
        });
        var json = JsonDocument.Parse(await res.Content.ReadAsStringAsync());
        return json.RootElement.GetProperty("id").GetString()!;
    }

    private async Task SetPriceAsync()
    {
        await _client.PostAsJsonAsync("/api/pricehistory", new
        {
            effectiveDate = "2026-01-01",
            pricePerKg = 25.50,
            notes = "Test price"
        });
    }

    [Fact]
    public async Task CreateTransaction_ShouldReturn201()
    {
        await AuthenticateAsync();
        await SetPriceAsync();
        var sellerId = await CreateSellerAsync();

        var response = await _client.PostAsJsonAsync("/api/transactions", new
        {
            sellerId,
            date = "2026-02-20",
            sackEntries = new[] { new { sacks = 4, weightKg = 100.5 } },
            hasCredit = false
        });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.True(json.RootElement.GetProperty("weightKg").GetDecimal() > 0);
        Assert.Equal(25.50m, json.RootElement.GetProperty("pricePerKg").GetDecimal());
    }

    [Fact]
    public async Task CreateTransaction_WithCredit_ShouldCreateBoth()
    {
        await AuthenticateAsync();
        await SetPriceAsync();
        var sellerId = await CreateSellerAsync();

        var response = await _client.PostAsJsonAsync("/api/transactions", new
        {
            sellerId,
            date = "2026-02-20",
            sackEntries = new[] { new { sacks = 4, weightKg = 200.0 } },
            hasCredit = true,
            creditAmount = 1000
        });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.True(json.RootElement.GetProperty("hasCredit").GetBoolean());
    }

    [Fact]
    public async Task GetTransactions_ShouldReturnPaged()
    {
        await AuthenticateAsync();

        var response = await _client.GetAsync("/api/transactions");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.True(json.RootElement.TryGetProperty("items", out _));
    }

    [Fact]
    public async Task GetTransaction_WithoutAuth_ShouldReturn401()
    {
        var response = await _client.GetAsync("/api/transactions");
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }
}
