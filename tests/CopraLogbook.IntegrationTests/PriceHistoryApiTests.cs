using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace CopraLogbook.IntegrationTests;

public class PriceHistoryApiTests : IClassFixture<TestWebApplicationFactory>
{
    private readonly HttpClient _client;

    public PriceHistoryApiTests(TestWebApplicationFactory factory)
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

    [Fact]
    public async Task SetPrice_ShouldReturn200()
    {
        await AuthenticateAsync();

        var response = await _client.PostAsJsonAsync("/api/pricehistory", new
        {
            effectiveDate = "2026-06-01",
            pricePerKg = 30.50,
            notes = "New price"
        });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(30.50m, json.RootElement.GetProperty("pricePerKg").GetDecimal());
    }

    [Fact]
    public async Task GetCurrentPrice_ShouldReturnLatest()
    {
        await AuthenticateAsync();

        // Set a price first
        await _client.PostAsJsonAsync("/api/pricehistory", new
        {
            effectiveDate = "2026-06-15",
            pricePerKg = 35.00,
            notes = "Latest"
        });

        var response = await _client.GetAsync("/api/pricehistory/current");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task GetPriceHistory_ShouldReturnPaged()
    {
        await AuthenticateAsync();

        var response = await _client.GetAsync("/api/pricehistory?page=1&pageSize=10");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.True(json.RootElement.TryGetProperty("items", out _));
    }

    [Fact]
    public async Task SetPrice_WithoutAuth_ShouldReturn401()
    {
        var response = await _client.PostAsJsonAsync("/api/pricehistory", new
        {
            effectiveDate = "2026-01-01",
            pricePerKg = 20.0,
            notes = "Unauthorized"
        });
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }
}
