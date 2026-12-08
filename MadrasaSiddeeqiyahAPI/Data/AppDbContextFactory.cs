using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace MadrasaSiddeeqiyahAPI.Data;

public sealed class AppDbContextFactory : IDesignTimeDbContextFactory<AppDbContext>
{
    private const string DesignTimeOnlyConnectionString =
        "Server=design-time-only.invalid;Database=MadrasaDesignTimeOnly;Integrated Security=False;Connect Timeout=1;Encrypt=True;TrustServerCertificate=False";

    public AppDbContext CreateDbContext(string[] args)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(DesignTimeOnlyConnectionString)
            .Options;

        return new AppDbContext(options);
    }
}
