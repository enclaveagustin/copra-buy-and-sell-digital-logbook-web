using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace CopraLogbook.IntegrationTests;

public class UsersApiTests : IClassFixture<TestWebApplicationFactory>
{
    private readonly HttpClient _client;

    public UsersApiTests(TestWebApplicationFactory factory)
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
    public async Task GetUsers_ShouldReturnPaged()
    {
        await AuthenticateAsync();

        var response = await _client.GetAsync("/api/users?page=1&pageSize=10");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var items = json.RootElement.GetProperty("items");
        Assert.True(items.GetArrayLength() >= 1); // at least the seeded admin
    }

    [Fact]
    public async Task CreateUser_ShouldReturn201()
    {
        await AuthenticateAsync();

        var response = await _client.PostAsJsonAsync("/api/users", new
        {
            username = "testcashier",
            password = "Cashier@123",
            fullName = "Test Cashier",
            role = "Cashier"
        });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal("testcashier", json.RootElement.GetProperty("username").GetString());
    }

    [Fact]
    public async Task GetUserById_ShouldReturnUser()
    {
        await AuthenticateAsync();

        // Get the admin user (seeded with known ID)
        var response = await _client.GetAsync("/api/users/00000000-0000-0000-0000-000000000001");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal("admin", json.RootElement.GetProperty("username").GetString());
    }

    [Fact]
    public async Task DeleteUser_ShouldReturn204()
    {
        await AuthenticateAsync();

        // Create a user first
        var createRes = await _client.PostAsJsonAsync("/api/users", new
        {
            username = "deleteme",
            password = "Delete@123",
            fullName = "Delete Me",
            role = "Cashier"
        });
        var createJson = JsonDocument.Parse(await createRes.Content.ReadAsStringAsync());
        var id = createJson.RootElement.GetProperty("id").GetString();

        var response = await _client.DeleteAsync($"/api/users/{id}");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
    }

    [Fact]
    public async Task GetUsers_WithoutAuth_ShouldReturn401()
    {
        var response = await _client.GetAsync("/api/users");
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }
}
