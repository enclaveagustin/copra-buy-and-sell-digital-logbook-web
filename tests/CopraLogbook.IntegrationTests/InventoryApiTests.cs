using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace CopraLogbook.IntegrationTests;

public class InventoryApiTests : IClassFixture<TestWebApplicationFactory>
{
    private readonly HttpClient _client;

    public InventoryApiTests(TestWebApplicationFactory factory)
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
    public async Task GetDailySummary_ShouldReturn200()
    {
        await AuthenticateAsync();

        var response = await _client.GetAsync("/api/inventory/summary?period=daily&date=2026-02-20");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task GetMonthlySummary_ShouldReturn200()
    {
        await AuthenticateAsync();

        var response = await _client.GetAsync("/api/inventory/summary?period=monthly&date=2026-02-01");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task GetSummary_WithoutAuth_ShouldReturn401()
    {
        var response = await _client.GetAsync("/api/inventory/summary?period=daily");
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }
}
