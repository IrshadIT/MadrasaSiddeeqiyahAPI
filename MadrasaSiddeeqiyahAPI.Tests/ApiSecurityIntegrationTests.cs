using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text.Json;
using MadrasaSiddeeqiyahAPI.Data;
using MadrasaSiddeeqiyahAPI.Models;
using MadrasaSiddeeqiyahAPI.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.IdentityModel.Tokens;
using Xunit;

namespace MadrasaSiddeeqiyahAPI.Tests;

public sealed class ApiSecurityIntegrationTests
{
    private const string AdminUsername = "integration-admin";
    private const string AdminPassword = "TestOnly-Admin-Password-987!";

    [Fact]
public async Task PasswordChangeEndpointUsesPasswordChangeRateLimit()
{
    using var factory = new SecurityApiFactory();
    using var client = factory.CreateClient();

    var token = await Login(client, AdminUsername, AdminPassword);
    client.DefaultRequestHeaders.Authorization =
        new AuthenticationHeaderValue("Bearer", token);

    for (var attempt = 1; attempt <= 3; attempt++)
    {
        using var response = await client.PostAsJsonAsync(
            "/api/auth/change-password",
            new
            {
                currentPassword = "Definitely-Wrong-Password-123!",
                newPassword = "TestOnly-New-Password-987!"
            });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    using var limited = await client.PostAsJsonAsync(
        "/api/auth/change-password",
        new
        {
            currentPassword = "Definitely-Wrong-Password-123!",
            newPassword = "TestOnly-New-Password-987!"
        });

    Assert.Equal(HttpStatusCode.TooManyRequests, limited.StatusCode);
}

    [Fact]
    public async Task FinanceDetailsRequireAdminAndSummaryOnlyReturnsAggregateValues()
    {
        using var factory = new SecurityApiFactory();
        using var client = factory.CreateClient();

        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/finance/expenses")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/finance/donations")).StatusCode);

        var summaryResponse = await client.GetAsync("/api/finance/summary");
        Assert.Equal(HttpStatusCode.OK, summaryResponse.StatusCode);
        using (var summaryJson = JsonDocument.Parse(await summaryResponse.Content.ReadAsStringAsync()))
        {
            var root = summaryJson.RootElement;
            Assert.True(root.TryGetProperty("lifetimeDonationsReceived", out _));
            Assert.True(root.TryGetProperty("lifetimeExpensesRecorded", out _));
            Assert.False(root.TryGetProperty("recentDonations", out _));
            Assert.False(root.TryGetProperty("recentExpenses", out _));
            Assert.False(root.TryGetProperty("donorName", out _));
            Assert.False(root.TryGetProperty("receiptNumber", out _));
            Assert.False(root.TryGetProperty("description", out _));
            Assert.False(root.TryGetProperty("spentBy", out _));
            Assert.False(root.TryGetProperty("purpose", out _));
        }

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", await Login(client, AdminUsername, AdminPassword));
        using var pageResponse = await client.GetAsync("/api/finance/donations?pageNumber=1&pageSize=1");
        Assert.Equal(HttpStatusCode.OK, pageResponse.StatusCode);
        using var pageJson = JsonDocument.Parse(await pageResponse.Content.ReadAsStringAsync());
        Assert.Equal(0, pageJson.RootElement.GetProperty("totalCount").GetInt32());
        Assert.Empty(pageJson.RootElement.GetProperty("items").EnumerateArray());
    }

    [Fact]
    public async Task PasswordChangeRevokesExistingBearerToken()
    {
        using var factory = new SecurityApiFactory();
        using var client = factory.CreateClient();
        var token = await Login(client, AdminUsername, AdminPassword);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/auth/profile")).StatusCode);

        var change = await client.PostAsJsonAsync("/api/auth/change-password", new
        {
            currentPassword = AdminPassword,
            newPassword = "TestOnly-Admin-Password-988!"
        });
        Assert.Equal(HttpStatusCode.OK, change.StatusCode);

        var staleTokenResponse = await client.GetAsync("/api/auth/profile");
        Assert.Equal(HttpStatusCode.Unauthorized, staleTokenResponse.StatusCode);
    }

    [Fact]
    public async Task OversizedAuthenticationCredentialsAreRejectedBeforePasswordHashing()
    {
        using var factory = new SecurityApiFactory();
        using var client = factory.CreateClient();
        var oversizedPassword = new string('A', 1025);

        var login = await client.PostAsJsonAsync("/api/auth/login", new { username = AdminUsername, password = oversizedPassword });
        Assert.Equal(HttpStatusCode.Unauthorized, login.StatusCode);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", await Login(client, AdminUsername, AdminPassword));
        var change = await client.PostAsJsonAsync("/api/auth/change-password", new
        {
            currentPassword = AdminPassword,
            newPassword = oversizedPassword
        });
        Assert.Equal(HttpStatusCode.BadRequest, change.StatusCode);
    }

    [Fact]
    public async Task DisablingOrDemotingAnAccountRevokesItsExistingToken()
    {
        using var factory = new SecurityApiFactory();
        using var adminClient = factory.CreateClient();
        adminClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", await Login(adminClient, AdminUsername, AdminPassword));

        var created = await adminClient.PostAsJsonAsync("/api/users", new
        {
            username = "integration-target",
            password = "TestOnly-Target-Password-987!",
            role = "Admin"
        });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var createdUser = await created.Content.ReadFromJsonAsync<UserResponse>();
        Assert.NotNull(createdUser);

        using var targetClient = factory.CreateClient();
        targetClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", await Login(targetClient, "integration-target", "TestOnly-Target-Password-987!"));
        Assert.Equal(HttpStatusCode.OK, (await targetClient.GetAsync("/api/auth/profile")).StatusCode);

        var demote = await adminClient.PutAsJsonAsync($"/api/users/{createdUser.Id}", new { role = "User" });
        Assert.Equal(HttpStatusCode.NoContent, demote.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await targetClient.GetAsync("/api/auth/profile")).StatusCode);

        var reenableAdmin = await adminClient.PutAsJsonAsync($"/api/users/{createdUser.Id}", new { role = "Admin", isActive = true });
        Assert.Equal(HttpStatusCode.NoContent, reenableAdmin.StatusCode);
        using var secondTargetClient = factory.CreateClient();
        secondTargetClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", await Login(secondTargetClient, "integration-target", "TestOnly-Target-Password-987!"));
        var disable = await adminClient.PutAsJsonAsync($"/api/users/{createdUser.Id}", new { isActive = false });
        Assert.Equal(HttpStatusCode.NoContent, disable.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await secondTargetClient.GetAsync("/api/auth/profile")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await adminClient.GetAsync("/api/auth/profile")).StatusCode);
    }

    [Fact]
    public async Task DeletedAccountCannotReuseItsOldToken()
    {
        using var factory = new SecurityApiFactory();
        using var admin = factory.CreateClient();
        admin.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", await Login(admin, AdminUsername, AdminPassword));
        var created = await admin.PostAsJsonAsync("/api/users", new
        {
            username = "integration-deleted",
            password = "TestOnly-Deleted-Password-987!",
            role = "User"
        });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var user = await created.Content.ReadFromJsonAsync<UserResponse>();
        Assert.NotNull(user);

        using var target = factory.CreateClient();
        target.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", await Login(target, user.Username, "TestOnly-Deleted-Password-987!"));
        Assert.Equal(HttpStatusCode.OK, (await target.GetAsync("/api/auth/profile")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await admin.DeleteAsync($"/api/users/{user.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await target.GetAsync("/api/auth/profile")).StatusCode);
    }

    [Fact]
    public async Task SignedTokenCannotForgeUsernameOrAdministratorRoleClaims()
    {
        using var factory = new SecurityApiFactory();
        using var admin = factory.CreateClient();
        admin.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", await Login(admin, AdminUsername, AdminPassword));
        var created = await admin.PostAsJsonAsync("/api/users", new
        {
            username = "integration-regular-user",
            password = "TestOnly-Regular-Password-987!",
            role = "User"
        });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);

        var (userId, securityStamp) = await GetUserSecurityState(factory, "integration-regular-user");
        var forgedToken = CreateToken(new[]
        {
            new Claim(ClaimTypes.NameIdentifier, userId.ToString(System.Globalization.CultureInfo.InvariantCulture)),
            new Claim(SecurityClaimTypes.SecurityStamp, securityStamp.ToString("D")),
            new Claim(ClaimTypes.Name, "spoofed-admin"),
            new Claim(ClaimTypes.Role, "Admin")
        }, DateTime.UtcNow.AddMinutes(10), "TestIssuer", "TestAudience", TestJwtKey);

        using var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", forgedToken);
        using var profile = await client.GetAsync("/api/auth/profile");
        Assert.Equal(HttpStatusCode.OK, profile.StatusCode);
        using var profileJson = JsonDocument.Parse(await profile.Content.ReadAsStringAsync());
        Assert.Equal("integration-regular-user", profileJson.RootElement.GetProperty("username").GetString());
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/users")).StatusCode);
    }

    [Fact]
    public async Task InvalidExpiredAndWrongIssuerTokensAreRejected()
    {
        using var factory = new SecurityApiFactory();
        using var client = factory.CreateClient();
        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, "1"),
            new Claim(SecurityClaimTypes.SecurityStamp, Guid.NewGuid().ToString("D")),
            new Claim(ClaimTypes.Name, "not-a-real-user"),
            new Claim(ClaimTypes.Role, "Admin")
        };

        var wrongIssuer = CreateToken(claims, DateTime.UtcNow.AddMinutes(10), "WrongIssuer", "TestAudience", TestJwtKey);
        var wrongAudience = CreateToken(claims, DateTime.UtcNow.AddMinutes(10), "TestIssuer", "WrongAudience", TestJwtKey);
        var expired = CreateToken(claims, DateTime.UtcNow.AddMinutes(-5), "TestIssuer", "TestAudience", TestJwtKey);
        var wrongSignature = CreateToken(claims, DateTime.UtcNow.AddMinutes(10), "TestIssuer", "TestAudience", Enumerable.Repeat((byte)9, 32).ToArray());
        var missingSubject = CreateToken(new[] { new Claim(ClaimTypes.Name, "not-a-real-user") }, DateTime.UtcNow.AddMinutes(10), "TestIssuer", "TestAudience", TestJwtKey);

        foreach (var token in new[] { "not-a-jwt", wrongIssuer, wrongAudience, expired, wrongSignature, missingSubject })
        {
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
            Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/auth/profile")).StatusCode);
        }
    }

    [Fact]
    public void ProductionStartupDoesNotInvokeDevelopmentMigrationOrSeedCallback()
    {
        var environment = new TestEnvironment { EnvironmentName = Environments.Production };
        var invoked = false;

        var initialized = StartupDataInitializer.RunDevelopmentInitializationIfNeeded(environment, () => invoked = true);

        Assert.False(initialized);
        Assert.False(invoked);
    }

    [Fact]
    public async Task LastActiveAdministratorCannotBeDisabledOrDeleted()
    {
        using var factory = new SecurityApiFactory();
        using var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", await Login(client, AdminUsername, AdminPassword));
        var adminId = await GetUserId(factory, AdminUsername);

        var disable = await client.PutAsJsonAsync($"/api/users/{adminId}", new { isActive = false });
        var delete = await client.DeleteAsync($"/api/users/{adminId}");
        Assert.Equal(HttpStatusCode.Conflict, disable.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, delete.StatusCode);
    }

    [Fact]
    public async Task CampusProvisioningIsAdminOnlyAndRejectsDuplicates()
    {
        using var factory = new SecurityApiFactory();
        using var anonymous = factory.CreateClient();
        var existingCampuses = await anonymous.GetFromJsonAsync<List<JsonElement>>("/api/campus");
        Assert.Empty(existingCampuses!);
        var body = new
        {
            name = "Synthetic Integration Campus",
            branchCode = "TEST-INT-01",
            address = "1 Test Road",
            city = "Test City",
            state = "Test State",
            latitude = 0.0,
            longitude = 0.0,
            studentCapacity = 20,
            currentStudents = 3,
            annualBudget = 1000m
        };

        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.PostAsJsonAsync("/api/campus", body)).StatusCode);

        using var admin = factory.CreateClient();
        admin.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", await Login(admin, AdminUsername, AdminPassword));
        using var createdCampusResponse = await admin.PostAsJsonAsync("/api/campus", body);
        Assert.Equal(HttpStatusCode.Created, createdCampusResponse.StatusCode);
        using (var campusJson = JsonDocument.Parse(await createdCampusResponse.Content.ReadAsStringAsync()))
        {
            var campus = campusJson.RootElement;
            Assert.True(campus.TryGetProperty("city", out _));
            Assert.False(campus.TryGetProperty("address", out _));
            Assert.False(campus.TryGetProperty("annualBudget", out _));
            Assert.False(campus.TryGetProperty("totalSpent", out _));
            Assert.False(campus.TryGetProperty("contactPhone", out _));
            Assert.False(campus.TryGetProperty("inchargePerson", out _));
            Assert.False(campus.TryGetProperty("latitude", out _));
        }
        Assert.Equal(HttpStatusCode.Conflict, (await admin.PostAsJsonAsync("/api/campus", body)).StatusCode);
        var invalid = new { name = "bad", branchCode = "bad", address = "", city = "", state = "", latitude = 91.0, longitude = 0.0, studentCapacity = 0, currentStudents = 2, annualBudget = -1m };
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/api/campus", invalid)).StatusCode);
    }

    [Fact]
    public async Task PublicHealthEndpointOmitsInfrastructureDetails()
    {
        using var factory = new SecurityApiFactory();
        using var client = factory.CreateClient();
        using var response = await client.GetAsync("/api/health");
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());

        Assert.Single(json.RootElement.EnumerateObject().ToArray());
        Assert.True(json.RootElement.TryGetProperty("status", out _));
        Assert.False(json.RootElement.TryGetProperty("database", out _));
        Assert.False(json.RootElement.TryGetProperty("environment", out _));
        Assert.False(json.RootElement.TryGetProperty("serverTimeUtc", out _));
    }

    [Fact]
    public async Task PublicAadhaarFormatCheckUsesAdmissionRateLimit()
    {
        using var factory = new SecurityApiFactory();
        using var client = factory.CreateClient();

        for (var attempt = 1; attempt <= 5; attempt++)
        {
            using var response = await client.PostAsJsonAsync("/api/student/verify-aadhaar", new { aadhaarNumber = "123456789012" });
            Assert.NotEqual(HttpStatusCode.TooManyRequests, response.StatusCode);
        }

        using var limited = await client.PostAsJsonAsync("/api/student/verify-aadhaar", new { aadhaarNumber = "123456789012" });
        Assert.Equal(HttpStatusCode.TooManyRequests, limited.StatusCode);
    }
    [Fact]
    public async Task LoginAndPublicAdmissionEndpointsAreRateLimited()
    {
        using var factory = new SecurityApiFactory();
        using var client = factory.CreateClient();

        for (var attempt = 1; attempt <= 5; attempt++)
        {
            Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsJsonAsync("/api/auth/login", new { username = "missing-user", password = "invalid" })).StatusCode);
        }
        Assert.Equal(HttpStatusCode.TooManyRequests, (await client.PostAsJsonAsync("/api/auth/login", new { username = "missing-user", password = "invalid" })).StatusCode);
        await Task.Delay(TimeSpan.FromMilliseconds(1100));
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsJsonAsync("/api/auth/login", new { username = "missing-user", password = "invalid" })).StatusCode);

        for (var attempt = 1; attempt <= 5; attempt++)
        {
            Assert.NotEqual(HttpStatusCode.TooManyRequests, (await client.PostAsJsonAsync("/api/student", new { fullName = "Synthetic applicant" })).StatusCode);
        }
        Assert.Equal(HttpStatusCode.TooManyRequests, (await client.PostAsJsonAsync("/api/student", new { fullName = "Synthetic applicant" })).StatusCode);
        await Task.Delay(TimeSpan.FromMilliseconds(1100));
        Assert.NotEqual(HttpStatusCode.TooManyRequests, (await client.PostAsJsonAsync("/api/student", new { fullName = "Synthetic applicant" })).StatusCode);
    }

    [Fact]
    public async Task InvalidAdmissionPayloadsReturnBadRequestWithoutCreatingStudents()
    {
        using var factory = new SecurityApiFactory();
        using var client = factory.CreateClient();

        using var incompleteResponse = await client.PostAsJsonAsync(
            "/api/student",
            new { fullName = "Synthetic applicant" });

        Assert.Equal(HttpStatusCode.BadRequest, incompleteResponse.StatusCode);

        using var invalidAadhaarResponse = await client.PostAsJsonAsync(
            "/api/student",
            new
            {
                fullName = "Synthetic applicant",
                fatherName = "Synthetic parent",
                phone = "9876543210",
                course = "Hifz",
                aadhaarNumber = "123456789012"
            });

        Assert.Equal(HttpStatusCode.BadRequest, invalidAadhaarResponse.StatusCode);

        var token = await Login(client, AdminUsername, AdminPassword);
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", token);

        using var studentsResponse = await client.GetAsync("/api/student");
        Assert.Equal(HttpStatusCode.OK, studentsResponse.StatusCode);

        using var json = JsonDocument.Parse(
            await studentsResponse.Content.ReadAsStringAsync());

        var totalCountProperty = json.RootElement
            .EnumerateObject()
            .Single(property => string.Equals(
                property.Name,
                "totalCount",
                StringComparison.OrdinalIgnoreCase));

        Assert.Equal(0, totalCountProperty.Value.GetInt32());
    }

    [Fact]
public async Task AuthRegister_RequiresAdministrator()
{
    using var factory = new SecurityApiFactory();

    // Anonymous users must not register accounts.
    using var anonymous = factory.CreateClient();
    using var anonymousResponse = await anonymous.PostAsJsonAsync(
        "/api/auth/register",
        new
        {
            username = "register-anonymous",
            password = "TestOnly-Register-Password-987!",
            role = "Admin"
        });

    Assert.Equal(
        HttpStatusCode.Unauthorized,
        anonymousResponse.StatusCode);

    // An administrator can register a regular user.
    using var admin = factory.CreateClient();
    admin.DefaultRequestHeaders.Authorization =
        new AuthenticationHeaderValue(
            "Bearer",
            await Login(admin, AdminUsername, AdminPassword));

    using var createdUser = await admin.PostAsJsonAsync(
        "/api/auth/register",
        new
        {
            username = "register-regular",
            password = "TestOnly-Regular-Password-987!",
            role = "User"
        });

    Assert.Equal(HttpStatusCode.Created, createdUser.StatusCode);

    // A regular user must not be allowed to register accounts.
    using var regularUser = factory.CreateClient();
    regularUser.DefaultRequestHeaders.Authorization =
        new AuthenticationHeaderValue(
            "Bearer",
            await Login(
                regularUser,
                "register-regular",
                "TestOnly-Regular-Password-987!"));

    using var forbiddenResponse = await regularUser.PostAsJsonAsync(
        "/api/auth/register",
        new
        {
            username = "register-forbidden",
            password = "TestOnly-Forbidden-Password-987!",
            role = "Admin"
        });

    Assert.Equal(
        HttpStatusCode.Forbidden,
        forbiddenResponse.StatusCode);

    // Verify the rejected requests did not create accounts.
    using var scope = factory.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

    Assert.False(await db.Users.AnyAsync(
        user => user.Username == "register-anonymous"));

    Assert.False(await db.Users.AnyAsync(
        user => user.Username == "register-forbidden"));
}


    private static async Task<string> Login(HttpClient client, string username, string password)
    {
        using var response = await client.PostAsJsonAsync("/api/auth/login", new { username, password });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return json.RootElement.GetProperty("token").GetString()!;
    }

    private static string CreateToken(IEnumerable<Claim> claims, DateTime expires, string issuer, string audience, byte[] signingKey)
    {
        var descriptor = new SecurityTokenDescriptor
        {
            Issuer = issuer,
            Audience = audience,
            Subject = new ClaimsIdentity(claims),
            NotBefore = DateTime.UtcNow.AddMinutes(-10),
            Expires = expires,
            SigningCredentials = new SigningCredentials(new SymmetricSecurityKey(signingKey), SecurityAlgorithms.HmacSha256)
        };
        return new JwtSecurityTokenHandler().WriteToken(new JwtSecurityTokenHandler().CreateToken(descriptor));
    }

    private static async Task<int> GetUserId(SecurityApiFactory factory, string username)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        return (await db.Users.SingleAsync(user => user.Username == username)).Id;
    }

    private static async Task<(int Id, Guid SecurityStamp)> GetUserSecurityState(SecurityApiFactory factory, string username)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var user = await db.Users.SingleAsync(account => account.Username == username);
        return (user.Id, user.SecurityStamp);
    }

    private sealed record UserResponse(int Id, string Username, string Role, bool IsActive, DateTime CreatedAt);
    private static readonly byte[] TestJwtKey = Enumerable.Range(0, 32).Select(value => (byte)value).ToArray();

    private sealed class TestEnvironment : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = Environments.Production;
        public string ApplicationName { get; set; } = "SecurityRegressionTests";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }

    private sealed class SecurityApiFactory : WebApplicationFactory<Program>
    {
        private readonly string _databaseName = Guid.NewGuid().ToString("N");

        static SecurityApiFactory()
        {
            // Minimal hosting reads this config before WebApplicationFactory can
            // replace the DbContext. Values are synthetic and test-only.
            Environment.SetEnvironmentVariable("ASPNETCORE_ENVIRONMENT", "Testing");
            Environment.SetEnvironmentVariable("ConnectionStrings__DefaultConnection", "Server=127.0.0.1;Database=TestOnlyNotConnected;User Id=not-used;Password=not-used;");
            Environment.SetEnvironmentVariable("JwtSettings__Key", Convert.ToBase64String(TestJwtKey));
            Environment.SetEnvironmentVariable("JwtSettings__Issuer", "TestIssuer");
            Environment.SetEnvironmentVariable("JwtSettings__Audience", "TestAudience");
            Environment.SetEnvironmentVariable("OpenTelemetry__Otlp__Endpoint", "");
            Environment.SetEnvironmentVariable("AdminBootstrap__Username", AdminUsername);
            Environment.SetEnvironmentVariable("AdminBootstrap__Password", AdminPassword);
            Environment.SetEnvironmentVariable("AbuseProtection__Login__PermitLimit", "5");
            Environment.SetEnvironmentVariable("AbuseProtection__Login__WindowSeconds", "1");
            Environment.SetEnvironmentVariable("AbuseProtection__Admission__PermitLimit", "5");
            Environment.SetEnvironmentVariable("AbuseProtection__Admission__WindowSeconds", "1");
        }

        public SecurityApiFactory()
        {
        }

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            builder.UseEnvironment("Testing");
            builder.ConfigureAppConfiguration((_, configuration) => configuration.AddInMemoryCollection(
                new Dictionary<string, string?>
                {
                    ["OpenTelemetry:Otlp:Endpoint"] = "",
                    ["AdminBootstrap:Username"] = AdminUsername,
                    ["AdminBootstrap:Password"] = AdminPassword,
                    ["AbuseProtection:Login:WindowSeconds"] = "1",
                    ["AbuseProtection:Admission:WindowSeconds"] = "1",
                    ["AbuseProtection:PasswordChange:PermitLimit"] = "3",
                    ["AbuseProtection:PasswordChange:WindowSeconds"] = "30"
                }));

            builder.ConfigureServices(services =>
            {
                services.RemoveAll<AppDbContext>();
                services.RemoveAll<DbContextOptions<AppDbContext>>();
                services.AddDbContext<AppDbContext>(options => options.UseInMemoryDatabase(_databaseName));

                using var provider = services.BuildServiceProvider();
                using var scope = provider.CreateScope();
                scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.EnsureCreated();
            });
        }

    }
}
