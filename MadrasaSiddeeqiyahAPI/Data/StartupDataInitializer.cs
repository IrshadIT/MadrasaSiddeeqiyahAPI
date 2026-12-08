using System;
using System.Linq;
using System.Threading.Tasks;
using MadrasaSiddeeqiyahAPI.Models;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;

namespace MadrasaSiddeeqiyahAPI.Data;

public static class StartupDataInitializer
{
    public static bool RunDevelopmentInitializationIfNeeded(
        IHostEnvironment environment,
        Action developmentInitialization)
    {
        ArgumentNullException.ThrowIfNull(environment);
        ArgumentNullException.ThrowIfNull(developmentInitialization);

        if (!environment.IsDevelopment())
        {
            return false;
        }

        developmentInitialization();
        return true;
    }

    public static async Task EnsureBootstrapAdminAsync(
        AppDbContext db,
        IConfiguration configuration,
        IPasswordHasher<User> passwordHasher,
        bool allowBootstrapAdminCreation)
    {
        if (await db.Users.AnyAsync())
        {
            return;
        }

        if (!allowBootstrapAdminCreation)
        {
            throw new InvalidOperationException(
                "No users exist. Bootstrap administrator creation is disabled. Enable AdminBootstrap:Enabled only for controlled initial provisioning.");
        }

        var username = configuration["AdminBootstrap:Username"]?.Trim();
        var password = configuration["AdminBootstrap:Password"];
        if (string.IsNullOrWhiteSpace(username) ||
            username.Length is < 3 or > 64 ||
            username.Any(char.IsWhiteSpace) || username.Any(char.IsControl))
        {
            throw new InvalidOperationException(
                "No users exist. Configure a valid AdminBootstrap:Username using a secure configuration provider.");
        }

        if (string.IsNullOrWhiteSpace(password) || password.Length is < 12 or > 1024)
        {
            throw new InvalidOperationException(
                "No users exist. Configure an AdminBootstrap:Password between 12 and 1024 characters using a secure configuration provider.");
        }

        var admin = new User
        {
            Username = username,
            Role = "Admin",
            IsActive = true,
            SecurityStamp = Guid.NewGuid(),
            CreatedAt = DateTime.UtcNow
        };
        admin.PasswordHash = passwordHasher.HashPassword(admin, password);

        db.Users.Add(admin);
        await db.SaveChangesAsync();
    }
}
