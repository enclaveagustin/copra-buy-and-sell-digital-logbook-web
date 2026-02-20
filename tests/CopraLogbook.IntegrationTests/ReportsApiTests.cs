using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace CopraLogbook.IntegrationTests;

public class ReportsApiTests : IClassFixture<TestWebApplicationFactory>
{
    private readonly HttpClient _client;

    public ReportsApiTests(TestWebApplicationFactory factory)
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
    public async Task TransactionReport_Pdf_ShouldReturnFile()
    {
        await AuthenticateAsync();

        var response = await _client.GetAsync("/api/reports/transactions?format=pdf");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("application/pdf", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task TransactionReport_Excel_ShouldReturnFile()
    {
        await AuthenticateAsync();

        var response = await _client.GetAsync("/api/reports/transactions?format=excel");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Contains("spreadsheetml", response.Content.Headers.ContentType?.MediaType ?? "");
    }

    [Fact]
    public async Task CreditReport_Pdf_ShouldReturnFile()
    {
        await AuthenticateAsync();

        var response = await _client.GetAsync("/api/reports/credits?format=pdf");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("application/pdf", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task InventoryReport_Pdf_ShouldReturnFile()
    {
        await AuthenticateAsync();

        var response = await _client.GetAsync("/api/reports/inventory?format=pdf");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("application/pdf", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task TransactionReport_WithDateRange_ShouldReturnFile()
    {
        await AuthenticateAsync();

        var response = await _client.GetAsync(
            "/api/reports/transactions?format=pdf&from=2026-01-01&to=2026-12-31");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Reports_WithoutAuth_ShouldReturn401()
    {
        var response = await _client.GetAsync("/api/reports/transactions?format=pdf");
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }
}
