using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace CopraLogbook.IntegrationTests;

public class CreditsApiTests : IClassFixture<TestWebApplicationFactory>
{
    private readonly HttpClient _client;

    public CreditsApiTests(TestWebApplicationFactory factory)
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

    private async Task<string> SetupSellerAndPrice()
    {
        await _client.PostAsJsonAsync("/api/pricehistory", new
        {
            effectiveDate = "2026-01-01",
            pricePerKg = 25.0,
            notes = "Test"
        });

        var res = await _client.PostAsJsonAsync("/api/sellers", new
        {
            fullName = "Credit Seller",
            address = "Cebu"
        });
        var json = JsonDocument.Parse(await res.Content.ReadAsStringAsync());
        return json.RootElement.GetProperty("id").GetString()!;
    }

    private async Task<string> CreateTransactionWithCredit(string sellerId)
    {
        var res = await _client.PostAsJsonAsync("/api/transactions", new
        {
            sellerId,
            date = "2026-02-15",
            sackEntries = new[] { new { sacks = 10, weightKg = 500.0 } },
            hasCredit = true,
            creditAmount = 5000
        });
        var json = JsonDocument.Parse(await res.Content.ReadAsStringAsync());
        return json.RootElement.GetProperty("id").GetString()!;
    }

    [Fact]
    public async Task GetCredits_ShouldReturnPaged()
    {
        await AuthenticateAsync();

        var response = await _client.GetAsync("/api/credits?page=1&pageSize=10");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.True(json.RootElement.TryGetProperty("items", out _));
    }

    [Fact]
    public async Task GetCredits_FilterByStatus_ShouldReturn200()
    {
        await AuthenticateAsync();

        var response = await _client.GetAsync("/api/credits?status=Unpaid");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task CreateCredit_ViaTransaction_ShouldAppearInList()
    {
        await AuthenticateAsync();
        var sellerId = await SetupSellerAndPrice();
        await CreateTransactionWithCredit(sellerId);

        var response = await _client.GetAsync("/api/credits?page=1&pageSize=10");
        var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var items = json.RootElement.GetProperty("items");
        Assert.True(items.GetArrayLength() > 0);
    }

    [Fact]
    public async Task GetCredits_WithoutAuth_ShouldReturn401()
    {
        var response = await _client.GetAsync("/api/credits");
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }
}
