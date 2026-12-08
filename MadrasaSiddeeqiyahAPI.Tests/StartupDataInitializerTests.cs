using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using MadrasaSiddeeqiyahAPI.Data;
using MadrasaSiddeeqiyahAPI.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace MadrasaSiddeeqiyahAPI.Tests;

public sealed class StartupDataInitializerTests
{
    [Fact]
    public async Task BootstrapDisabled_ThrowsWithoutCreatingAdmin()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase($"bootstrap-disabled-{Guid.NewGuid():N}")
            .Options;

        await using var db = new AppDbContext(options);

        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["AdminBootstrap:Username"] = "test-admin",
                ["AdminBootstrap:Password"] = "TestOnly-Bootstrap-Password-123!"
            })
            .Build();

        var exception = await Assert.ThrowsAsync<InvalidOperationException>(
            () => StartupDataInitializer.EnsureBootstrapAdminAsync(
                db,
                configuration,
                new PasswordHasher<User>(),
                false));

        Assert.Contains("disabled", exception.Message.ToLowerInvariant());
        Assert.Empty(await db.Users.ToListAsync());
    }

    [Fact]
    public async Task BootstrapEnabled_CreatesAdminWithHashedPassword()
    {
        const string testPassword = "TestOnly-Bootstrap-Password-123!";

        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase($"bootstrap-enabled-{Guid.NewGuid():N}")
            .Options;

        await using var db = new AppDbContext(options);

        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["AdminBootstrap:Username"] = "test-admin",
                ["AdminBootstrap:Password"] = testPassword
            })
            .Build();

        var hasher = new PasswordHasher<User>();

        await StartupDataInitializer.EnsureBootstrapAdminAsync(
            db,
            configuration,
            hasher,
            true);

        var admin = await db.Users.SingleAsync();

        Assert.Equal("test-admin", admin.Username);
        Assert.Equal("Admin", admin.Role);
        Assert.True(admin.IsActive);
        Assert.NotEqual(testPassword, admin.PasswordHash);
        Assert.Equal(
            PasswordVerificationResult.Success,
            hasher.VerifyHashedPassword(admin, admin.PasswordHash, testPassword));
    }
}