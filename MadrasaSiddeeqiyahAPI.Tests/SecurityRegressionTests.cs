using System.Security.Claims;
using System.Text.Json;
using MadrasaSiddeeqiyahAPI.Controllers;
using MadrasaSiddeeqiyahAPI.Data;
using MadrasaSiddeeqiyahAPI.DTOs;
using MadrasaSiddeeqiyahAPI.Models;
using MadrasaSiddeeqiyahAPI.Services;
using MadrasaSiddeeqiyahAPI.Validators;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace MadrasaSiddeeqiyahAPI.Tests;

public sealed class SecurityRegressionTests
{
    [Fact]
    public void DesignTimeFactoryUsesFixedSyntheticSqlServerTargetWithoutConnecting()
    {
        var factory = new AppDbContextFactory();
        using var context = factory.CreateDbContext(
            ["--connection", "Server=ambient-probe.invalid;Database=AmbientProbe"]);
        var connection = context.Database.GetDbConnection();

        Assert.True(
            context.Database.ProviderName == "Microsoft.EntityFrameworkCore.SqlServer",
            "The design-time factory did not configure the SQL Server provider.");
        Assert.True(
            connection.DataSource == "design-time-only.invalid",
            "The design-time factory did not use its synthetic host.");
        Assert.True(
            connection.Database == "MadrasaDesignTimeOnly",
            "The design-time factory did not use its synthetic database.");
    }

    [Fact]
    public async Task PublicStudentCreationAlwaysLeavesIdentityUnverified()
    {
        await using var context = CreateContext();
        var service = new StudentService(context);

        var clientPayload = JsonSerializer.Serialize(new
        {
            fullName = "Test Student",
            fatherName = "Test Parent",
            phone = "9876543210",
            course = "Hifz",
            aadhaarNumber = "234567890124",
            isAadhaarVerified = true,
            aadhaarVerifiedAt = DateTime.UtcNow
        });
        var createDto = JsonSerializer.Deserialize<StudentCreateDto>(
            clientPayload,
            new JsonSerializerOptions(JsonSerializerDefaults.Web))!;
        var created = await service.CreateStudentAsync(createDto);

        Assert.False(created.IsAadhaarVerified);
        Assert.Null(created.AadhaarVerifiedAt);
        Assert.False(context.Students.Single().IsAadhaarVerified);
        Assert.Null(context.Students.Single().AadhaarVerifiedAt);
    }

    [Fact]
    public void AadhaarChecksumEndpointDoesNotClaimIdentityVerification()
    {
        using var context = CreateContext();
        var response = new StudentService(context).VerifyAadhaar(new AadhaarVerifyRequestDto
        {
            AadhaarNumber = "234567890124"
        });

        Assert.True(response.IsValid);
        Assert.False(response.IsVerified);
        Assert.Null(response.VerifiedAt);
        Assert.Contains("Identity has not been verified", response.Message);
    }

    [Fact]
    public void AadhaarValidatorRejectsNonAsciiDigitsWithoutThrowing()
    {
        using var context = CreateContext();
        var response = new StudentService(context).VerifyAadhaar(new AadhaarVerifyRequestDto
        {
            AadhaarNumber = "٢٣٤٥٦٧٨٩٠١٢٤"
        });

        Assert.False(response.IsValid);
        Assert.False(response.IsVerified);
    }

    [Fact]
    public async Task LegacyMalformedIdentifierIsNeverReturnedUnmasked()
    {
        await using var context = CreateContext();
        var student = new Student
        {
            FullName = "Synthetic Test Student",
            FatherName = "Synthetic Test Parent",
            Phone = "9876543210",
            Course = "Hifz",
            AadhaarNumber = "legacy-full-value-12345678901234",
            Status = "Pending"
        };
        context.Students.Add(student);
        await context.SaveChangesAsync();

        var result = await new StudentService(context).GetStudentByIdAsync(student.Id);

        Assert.NotNull(result);
        Assert.Equal("REDACTED", result.AadhaarNumber);
        Assert.DoesNotContain("12345678901234", result.AadhaarNumber);
    }

    [Fact]
    public void StudentUpdateValidatorAcceptsOnlyEmptyMaskedOrChecksumValidAadhaar()
    {
        var validator = new StudentUpdateDtoValidator();
        var valid = new StudentUpdateDto
        {
            FullName = "Test Student",
            FatherName = "Test Parent",
            Phone = "9876543210",
            Course = "Hifz",
            AadhaarNumber = "XXXX-XXXX-0124",
            Status = "Pending"
        };
        var invalid = new StudentUpdateDto
        {
            FullName = "Test Student",
            FatherName = "Test Parent",
            Phone = "9876543210",
            Course = "Hifz",
            AadhaarNumber = "1234",
            Status = "Pending"
        };

        Assert.True(validator.Validate(valid).IsValid);
        Assert.False(validator.Validate(invalid).IsValid);
    }

    [Fact]
    public async Task StudentUpdateClearsLegacyClientClaimedVerification()
    {
        await using var context = CreateContext();
        var student = new Student
        {
            FullName = "Test Student",
            FatherName = "Test Parent",
            Phone = "9876543210",
            Course = "Hifz",
            AadhaarNumber = "XXXX-XXXX-0124",
            IsAadhaarVerified = true,
            AadhaarVerifiedAt = DateTime.UtcNow,
            Status = "Pending"
        };
        context.Students.Add(student);
        await context.SaveChangesAsync();

        var updatePayload = JsonSerializer.Serialize(new
        {
            fullName = student.FullName,
            fatherName = student.FatherName,
            phone = student.Phone,
            course = student.Course,
            aadhaarNumber = student.AadhaarNumber,
            status = student.Status,
            isAadhaarVerified = true,
            aadhaarVerifiedAt = DateTime.UtcNow
        });
        var updateDto = JsonSerializer.Deserialize<StudentUpdateDto>(
            updatePayload,
            new JsonSerializerOptions(JsonSerializerDefaults.Web))!;
        await new StudentService(context).UpdateStudentAsync(student.Id, updateDto);

        Assert.False(student.IsAadhaarVerified);
        Assert.Null(student.AadhaarVerifiedAt);
    }

    [Fact]
    public async Task CsvExportNeutralizesFormulaPrefixesAcrossUserFields()
    {
        await using var context = CreateContext();
        context.Students.Add(new Student
        {
            FullName = "=HYPERLINK(\"https://attacker.invalid\",\"click\")",
            FatherName = "  @SUM(1,1)",
            Phone = "+cmd|' /C calc'!A0",
            Course = "-2+3",
            Status = "=1+1",
            ApplicationDate = DateTime.UnixEpoch
        });
        await context.SaveChangesAsync();

        var csv = await new StudentService(context).ExportStudentsCsvAsync(new StudentQueryParameters());

        Assert.Contains("'=HYPERLINK(", csv);
        Assert.Contains("'  @SUM(1,1)", csv);
        Assert.Contains("'+cmd|", csv);
        Assert.Contains("'-2+3", csv);
        Assert.Contains("'=1+1", csv);
    }

    [Fact]
    public async Task StudentPageSizeIsCappedAtOneHundred()
    {
        await using var context = CreateContext();
        var result = await new StudentService(context).GetStudentsAsync(new StudentQueryParameters
        {
            PageSize = 1000
        });

        Assert.Equal(100, result.PageSize);
    }

    [Fact]
    public async Task FinancePagesCapSizeAndOrderByDateThenId()
    {
        await using var context = CreateContext();
        var sameDate = DateTime.UnixEpoch.AddDays(10);
        context.Expenses.AddRange(
            new Expense { Title = "Synthetic expense one", Category = "Synthetic", Amount = 1m, Date = sameDate },
            new Expense { Title = "Synthetic expense two", Category = "Synthetic", Amount = 2m, Date = sameDate },
            new Expense { Title = "Synthetic expense three", Category = "Synthetic", Amount = 3m, Date = sameDate.AddDays(-1) });
        context.Donations.AddRange(
            new Donation { DonorName = "Synthetic test donor one", Amount = 1m, Date = sameDate },
            new Donation { DonorName = "Synthetic test donor two", Amount = 2m, Date = sameDate },
            new Donation { DonorName = "Synthetic test donor three", Amount = 3m, Date = sameDate.AddDays(-1) });
        await context.SaveChangesAsync();
        var service = new FinanceService(context);

        var expenses = await service.GetExpensesAsync(null, null, 1, 2);
        var donations = await service.GetDonationsAsync(1, 2);
        var oversized = await service.GetExpensesAsync(null, null, 1, 1000);

        Assert.Equal(3, expenses.TotalCount);
        Assert.Equal(2, expenses.TotalPages);
        Assert.Equal(new[] { 2, 1 }, expenses.Items.Select(item => item.Id));
        Assert.Equal(new[] { 2, 1 }, donations.Items.Select(item => item.Id));
        Assert.Equal(100, oversized.PageSize);
        Assert.Equal(3, oversized.Items.Count);
    }

    [Fact]
    public async Task PublicCampusResponseDoesNotIncludePrivateOrMixedPeriodFinanceFields()
    {
        await using var context = CreateContext();
        var campus = new Campus
        {
            Name = "Synthetic Test Campus",
            BranchCode = "TEST-01"
        };
        context.Campuses.Add(campus);
        await context.SaveChangesAsync();

        var service = new FinanceService(context);
        var allCampuses = await service.GetCampusesAsync();
        var campusById = await service.GetCampusByIdAsync(campus.Id);

        Assert.Equal(campus.Id, Assert.Single(allCampuses).Id);
        Assert.Equal(campus.Name, campusById!.Name);
        var serialized = JsonSerializer.Serialize(allCampuses[0]);
        Assert.DoesNotContain("AnnualBudget", serialized);
        Assert.DoesNotContain("TotalSpent", serialized);
        Assert.DoesNotContain("TotalReceived", serialized);
        Assert.DoesNotContain("ContactPhone", serialized);
        Assert.DoesNotContain("InchargePerson", serialized);
        Assert.DoesNotContain("Address", serialized);
    }

    [Fact]
    public void UserCreationRejectsUnsupportedRolesAndWeakPasswords()
    {
        using var context = CreateContext();
        var controller = CreateUsersController(context, "root-admin");

        var weakPassword = controller.CreateUser(new UserCreateDto
        {
            Username = "new-user",
            Password = "short",
            Role = "User"
        });
        var unsupportedRole = controller.CreateUser(new UserCreateDto
        {
            Username = "new-user",
            Password = "long-enough-password",
            Role = "SuperAdmin"
        });
        var unsupportedUpdateRole = controller.UpdateUser(1, new UserUpdateDto { Role = "SuperAdmin" });
        var weakUpdatePassword = controller.UpdateUser(1, new UserUpdateDto { Password = "short" });

        Assert.IsType<BadRequestObjectResult>(weakPassword.Result);
        Assert.IsType<BadRequestObjectResult>(unsupportedRole.Result);
        Assert.IsType<BadRequestObjectResult>(unsupportedUpdateRole);
        Assert.IsType<BadRequestObjectResult>(weakUpdatePassword);
        Assert.Empty(context.Users);
    }

           [Fact]
    public void UserCreationRejectsElevenCharactersAndAcceptsTwelve()
    {
        using var context = CreateContext();
        var controller = CreateUsersController(context, "root-admin");

        var elevenCharacterPassword = controller.CreateUser(
            new UserCreateDto
            {
                Username = "eleven-char-user",
                Password = "12345678901",
                Role = "User"
            });

        Assert.IsType<BadRequestObjectResult>(elevenCharacterPassword.Result);
        Assert.Empty(context.Users);

        var twelveCharacterPassword = controller.CreateUser(
            new UserCreateDto
            {
                Username = "twelve-char-user",
                Password = "123456789012",
                Role = "User"
            });

        Assert.False(twelveCharacterPassword.Result is BadRequestObjectResult);
        Assert.Single(context.Users);
    }

    [Fact]
    public async Task StudentStatusServiceRejectsUnsupportedValues()
    {
        await using var context = CreateContext();
        var service = new StudentService(context);

        await Assert.ThrowsAsync<ArgumentException>(() => service.UpdateStudentStatusAsync(1, "Enrolled"));
        await Assert.ThrowsAsync<ArgumentException>(() => service.BulkUpdateStatusAsync(new List<int> { 1 }, "Enrolled"));
        Assert.Empty(context.Students);
    }

    [Fact]
    public async Task BulkStatusUpdateRejectsOversizedBatchesAndCountsDistinctMatches()
    {
        await using var context = CreateContext();
        context.Students.AddRange(
            new Student { FullName = "Synthetic One", FatherName = "Synthetic Parent", Phone = "9876543210", Course = "Hifz", Status = "Pending" },
            new Student { FullName = "Synthetic Two", FatherName = "Synthetic Parent", Phone = "9876543211", Course = "Hifz", Status = "Pending" });
        await context.SaveChangesAsync();
        var service = new StudentService(context);

        var updated = await service.BulkUpdateStatusAsync(new List<int> { 1, 1, 2, 999 }, "Approved");
        await Assert.ThrowsAsync<ArgumentException>(() => service.BulkUpdateStatusAsync(
            Enumerable.Range(1, StudentStatuses.MaximumBulkUpdateCount + 1).ToList(), "Approved"));

        Assert.Equal(2, updated);
        Assert.All(context.Students, student => Assert.Equal("Approved", student.Status));
    }

    [Fact]
    public void LastAdministratorCannotBeDemotedOrDeleted()
    {
        using var context = CreateContext();
        context.Users.Add(new User
        {
            Username = "stale-admin-token-user",
            Role = "User",
            PasswordHash = "test-hash"
        });
        context.SaveChanges();
        var admin = AddAdmin(context, "final-admin");
        var controller = CreateUsersController(context, "root-admin");

        var demote = controller.UpdateUser(admin.Id, new UserUpdateDto { Role = "User" });
        var delete = controller.DeleteUser(admin.Id);

        Assert.IsType<ConflictObjectResult>(demote);
        Assert.IsType<ConflictObjectResult>(delete);
        Assert.Equal("Admin", context.Users.Single(user => user.Id == admin.Id).Role);
    }

    [Fact]
    public void AdministratorCannotDeleteTheAccountUsedForTheRequest()
    {
        using var context = CreateContext();
        var admin = AddAdmin(context, "root-admin");
        AddAdmin(context, "backup-admin");
        var controller = CreateUsersController(context, "root-admin");

        var result = controller.DeleteUser(admin.Id);
        var demoteSelf = controller.UpdateUser(admin.Id, new UserUpdateDto { Role = "User" });

        Assert.IsType<ConflictObjectResult>(result);
        Assert.IsType<ConflictObjectResult>(demoteSelf);
        Assert.Equal(2, context.Users.Count());
        Assert.Equal("Admin", admin.Role);
    }

    private static AppDbContext CreateContext()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new AppDbContext(options);
    }

    private static User AddAdmin(AppDbContext context, string username)
    {
        var user = new User { Username = username, Role = "Admin", PasswordHash = "test-hash" };
        context.Users.Add(user);
        context.SaveChanges();
        return user;
    }

    private static UsersController CreateUsersController(AppDbContext context, string username)
    {
        var controller = new UsersController(context, new PasswordHasher<User>());
        var identity = new ClaimsIdentity(new[] { new Claim(ClaimTypes.Name, username) }, "test");
        controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(identity) }
        };
        return controller;
    }
}
