using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace CopraLogbook.IntegrationTests;

public class SellersApiTests : IClassFixture<TestWebApplicationFactory>
{
    private readonly HttpClient _client;

    public SellersApiTests(TestWebApplicationFactory factory)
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
        var content = await response.Content.ReadAsStringAsync();
        var json = JsonDocument.Parse(content);
        var token = json.RootElement.GetProperty("accessToken").GetString()!;
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
    }

    [Fact]
    public async Task CreateSeller_ShouldReturn201()
    {
        await AuthenticateAsync();

        var response = await _client.PostAsJsonAsync("/api/sellers", new
        {
            fullName = "Juan dela Cruz",
            address = "Manila",
            contactNumber = "09171234567"
        });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var content = await response.Content.ReadAsStringAsync();
        var json = JsonDocument.Parse(content);
        Assert.Equal("Juan dela Cruz", json.RootElement.GetProperty("fullName").GetString());
    }

    [Fact]
    public async Task GetSellers_ShouldReturnPaged()
    {
        await AuthenticateAsync();

        var response = await _client.GetAsync("/api/sellers?page=1&pageSize=20");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var content = await response.Content.ReadAsStringAsync();
        var json = JsonDocument.Parse(content);
        Assert.True(json.RootElement.TryGetProperty("items", out _));
        Assert.True(json.RootElement.TryGetProperty("totalCount", out _));
    }

    [Fact]
    public async Task GetSellerById_NotFound_ShouldReturn404()
    {
        await AuthenticateAsync();

        var response = await _client.GetAsync($"/api/sellers/{Guid.NewGuid()}");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task UpdateSeller_ShouldReturn200()
    {
        await AuthenticateAsync();

        // Create first
        var createRes = await _client.PostAsJsonAsync("/api/sellers", new
        {
            fullName = "Original Name",
            address = "Cebu",
            contactNumber = "09180000000"
        });
        var createJson = JsonDocument.Parse(await createRes.Content.ReadAsStringAsync());
        var id = createJson.RootElement.GetProperty("id").GetString();

        // Update
        var updateRes = await _client.PutAsJsonAsync($"/api/sellers/{id}", new
        {
            fullName = "Updated Name",
            address = "Davao",
            contactNumber = "09181111111",
            type = "Seller"
        });

        Assert.Equal(HttpStatusCode.OK, updateRes.StatusCode);
        var updateJson = JsonDocument.Parse(await updateRes.Content.ReadAsStringAsync());
        Assert.Equal("Updated Name", updateJson.RootElement.GetProperty("fullName").GetString());
    }

    [Fact]
    public async Task DeleteSeller_ShouldReturn204()
    {
        await AuthenticateAsync();

        var createRes = await _client.PostAsJsonAsync("/api/sellers", new
        {
            fullName = "To Delete",
            address = "Nowhere"
        });
        var json = JsonDocument.Parse(await createRes.Content.ReadAsStringAsync());
        var id = json.RootElement.GetProperty("id").GetString();

        var deleteRes = await _client.DeleteAsync($"/api/sellers/{id}");

        Assert.Equal(HttpStatusCode.NoContent, deleteRes.StatusCode);
    }
}
