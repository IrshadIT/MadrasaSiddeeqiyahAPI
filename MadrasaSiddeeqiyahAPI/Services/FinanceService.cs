
using MadrasaSiddeeqiyahAPI.Data;
using MadrasaSiddeeqiyahAPI.DTOs;
using MadrasaSiddeeqiyahAPI.Models;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace MadrasaSiddeeqiyahAPI.Services
{
    public interface IFinanceService
    {
        Task<FinanceSummaryDto> GetPublicSummaryAsync();

        Task<FinancePagedResult<ExpenseReadDto>> GetExpensesAsync(
            string? category,
            string? campus,
            int pageNumber,
            int pageSize);

        Task<ExpenseReadDto> CreateExpenseAsync(
            ExpenseCreateDto dto);

        Task<FinancePagedResult<DonationReadDto>> GetDonationsAsync(
            int pageNumber,
            int pageSize);

        Task<CampusDto> CreateCampusAsync(CampusCreateDto dto);

        Task<DonationReadDto> CreateDonationAsync(
            DonationCreateDto dto);

        Task<List<CampusDto>> GetCampusesAsync();

        Task<CampusDto?> GetCampusByIdAsync(int id);
    }

    public class FinanceService : IFinanceService
    {
        private readonly AppDbContext _context;

        private const string MainCampusName =
            "Main Campus - Hifz & Aalim Academy";

        public FinanceService(AppDbContext context)
        {
            _context = context;
        }

        // ----------------------------------------------------
        // PUBLIC FINANCIAL SUMMARY
        // Totals are calculated from actual transactions.
        // ----------------------------------------------------

        public async Task<FinanceSummaryDto> GetPublicSummaryAsync()
        {
            var totalDonations =
                await _context.Donations
                    .AsNoTracking()
                    .SumAsync(d => (decimal?)d.Amount) ?? 0m;

            var totalExpenses =
                await _context.Expenses
                    .AsNoTracking()
                    .SumAsync(e => (decimal?)e.Amount) ?? 0m;

            var campuses = await _context.Campuses
                .AsNoTracking()
                .ToListAsync();

            var categoryTotals = await _context.Expenses
                .AsNoTracking()
                .GroupBy(e => e.Category)
                .Select(g => new { Category = g.Key, Amount = g.Sum(e => e.Amount) })
                .ToListAsync();

            var categoryBreakdown = categoryTotals
                .Select(item => new CategorySpendingDto
                {
                    Category = item.Category,
                    Amount = item.Amount,
                    Percentage = totalExpenses > 0
                        ? Math.Round((double)(item.Amount / totalExpenses * 100m), 1)
                        : 0
                })
                .OrderByDescending(item => item.Amount)
                .ToList();

            return new FinanceSummaryDto
            {
                LifetimeDonationsReceived = totalDonations,
                LifetimeExpensesRecorded = totalExpenses,
                RecordedNetDifference = totalDonations - totalExpenses,
                CategoryBreakdown = categoryBreakdown,
                TotalCampuses = campuses.Count,

                TotalStudentsEnrolled =
                    campuses.Sum(c => c.CurrentStudents),

                TotalCapacity =
                    campuses.Sum(c => c.StudentCapacity)
            };
        }

        // ----------------------------------------------------
        // GET EXPENSES
        // ----------------------------------------------------

        public async Task<FinancePagedResult<ExpenseReadDto>> GetExpensesAsync(
            string? category,
            string? campus,
            int requestedPageNumber,
            int requestedPageSize)
        {
            var query = _context.Expenses.AsNoTracking();

            if (!string.IsNullOrWhiteSpace(category)
                && !string.Equals(
                    category,
                    "All",
                    StringComparison.OrdinalIgnoreCase))
            {
                query = query.Where(e => e.Category == category);
            }

            if (!string.IsNullOrWhiteSpace(campus)
                && !string.Equals(
                    campus,
                    "All",
                    StringComparison.OrdinalIgnoreCase))
            {
                var campusFilter =
                    await ResolveCampusNameAsync(campus);

                query = query.Where(
                    e => e.CampusName == campusFilter);
            }

            var (pageNumber, pageSize) = NormalizePage(requestedPageNumber, requestedPageSize);
            var totalCount = await query.CountAsync();
            var items = await query
                .OrderByDescending(e => e.Date)
                .ThenByDescending(e => e.Id)
                .Skip((pageNumber - 1) * pageSize)
                .Take(pageSize)
                .Select(e => MapExpense(e))
                .ToListAsync();

            return CreatePage(items, totalCount, pageNumber, pageSize);
        }

        // ----------------------------------------------------
        // CREATE EXPENSE
        // Validate the campus before saving the transaction.
        // Transaction records are the source of truth.
        // ----------------------------------------------------

        public async Task<ExpenseReadDto> CreateExpenseAsync(
            ExpenseCreateDto dto)
        {
            if (dto == null)
            {
                throw new ArgumentException(
                    "An expense request is required.",
                    nameof(dto));
            }

            var campusName =
                await ResolveAndValidateCampusNameAsync(
                    dto.CampusName);

            var expense = new Expense
            {
                Title = dto.Title,
                Category = dto.Category,
                Amount = dto.Amount,

                Date = dto.Date == default
                    ? DateTime.UtcNow
                    : dto.Date,

                SpentBy = dto.SpentBy,
                ReceiptNumber =
                    string.IsNullOrWhiteSpace(dto.ReceiptNumber)
                        ? $"VCH-{DateTime.UtcNow.Ticks % 1000000}"
                        : dto.ReceiptNumber,

                Description = dto.Description,
                CampusName = campusName
            };

            _context.Expenses.Add(expense);

            await _context.SaveChangesAsync();

            return MapExpense(expense);
        }

        // ----------------------------------------------------
        // GET DONATIONS
        // ----------------------------------------------------

        public async Task<FinancePagedResult<DonationReadDto>> GetDonationsAsync(
            int requestedPageNumber,
            int requestedPageSize)
        {
            var (pageNumber, pageSize) = NormalizePage(requestedPageNumber, requestedPageSize);
            var query = _context.Donations.AsNoTracking();
            var totalCount = await query.CountAsync();
            var items = await query
                .AsNoTracking()
                .OrderByDescending(d => d.Date)
                .ThenByDescending(d => d.Id)
                .Skip((pageNumber - 1) * pageSize)
                .Take(pageSize)
                .Select(d => MapDonation(d))
                .ToListAsync();

            return CreatePage(items, totalCount, pageNumber, pageSize);
        }

        public async Task<CampusDto> CreateCampusAsync(CampusCreateDto dto)
        {
            if (dto == null)
            {
                throw new ArgumentException("Campus details are required.", nameof(dto));
            }

            var name = dto.Name?.Trim();
            var branchCode = dto.BranchCode?.Trim();
            var address = dto.Address?.Trim();
            var city = dto.City?.Trim();
            var state = dto.State?.Trim();

            if (string.IsNullOrWhiteSpace(name) || name.Length > 160 ||
                string.IsNullOrWhiteSpace(branchCode) || branchCode.Length > 32 ||
                string.IsNullOrWhiteSpace(address) || address.Length > 300 ||
                string.IsNullOrWhiteSpace(city) || city.Length > 100 ||
                string.IsNullOrWhiteSpace(state) || state.Length > 100)
            {
                throw new ArgumentException("Campus name, branch code, address, city, and state are required and must be within their length limits.", nameof(dto));
            }

            if (dto.Latitude is < -90 or > 90 || dto.Longitude is < -180 or > 180 ||
                dto.StudentCapacity <= 0 || dto.CurrentStudents < 0 ||
                dto.CurrentStudents > dto.StudentCapacity || dto.AnnualBudget < 0)
            {
                throw new ArgumentException("Campus coordinates, capacity, enrollment, or budget are invalid.", nameof(dto));
            }

            var alreadyExists = await _context.Campuses.AnyAsync(c =>
                c.Name == name || c.BranchCode == branchCode);
            if (alreadyExists)
            {
                throw new InvalidOperationException("A campus with this name or branch code already exists.");
            }

            var campus = new Campus
            {
                Name = name,
                BranchCode = branchCode,
                Address = address,
                City = city,
                State = state,
                Latitude = dto.Latitude,
                Longitude = dto.Longitude,
                StudentCapacity = dto.StudentCapacity,
                CurrentStudents = dto.CurrentStudents,
                AnnualBudget = dto.AnnualBudget,
                TotalSpent = 0m,
                TotalReceived = 0m,
                GoogleMapEmbedUrl = string.Empty,
                InchargePerson = string.Empty,
                ContactPhone = string.Empty
            };

            _context.Campuses.Add(campus);
            await _context.SaveChangesAsync();
            return MapPublicCampus(campus);
        }

        // ----------------------------------------------------
        // CREATE DONATION
        // Validate the campus before saving the transaction.
        // Transaction records are the source of truth.
        // ----------------------------------------------------

        public async Task<DonationReadDto> CreateDonationAsync(
            DonationCreateDto dto)
        {
            if (dto == null)
            {
                throw new ArgumentException(
                    "A donation request is required.",
                    nameof(dto));
            }

            var campusName =
                await ResolveAndValidateCampusNameAsync(
                    dto.CampusName);

            var donation = new Donation
            {
                DonorName =
                    string.IsNullOrWhiteSpace(dto.DonorName)
                        ? "Anonymous"
                        : dto.DonorName.Trim(),

                Amount = dto.Amount,

                Date = dto.Date == default
                    ? DateTime.UtcNow
                    : dto.Date,

                Purpose = dto.Purpose,

                ReceiptNumber =
                    string.IsNullOrWhiteSpace(dto.ReceiptNumber)
                        ? $"DON-{DateTime.UtcNow.Ticks % 1000000}"
                        : dto.ReceiptNumber.Trim(),

                CampusName = campusName
            };

            _context.Donations.Add(donation);

            await _context.SaveChangesAsync();

            return MapDonation(donation);
        }

        // ----------------------------------------------------
        // GET ALL CAMPUSES
        // Calculate campus totals using transaction records.
        // ----------------------------------------------------

        public async Task<List<CampusDto>> GetCampusesAsync()
        {
            var campuses = await _context.Campuses
                .AsNoTracking()
                .OrderBy(c => c.Id)
                .ToListAsync();
            return campuses.Select(MapPublicCampus).ToList();
        }

        // ----------------------------------------------------
        // GET CAMPUS BY ID
        // Use the same transaction-based calculations.
        // ----------------------------------------------------

        public async Task<CampusDto?> GetCampusByIdAsync(int id)
        {
            var campus = await _context.Campuses
                .AsNoTracking()
                .FirstOrDefaultAsync(c => c.Id == id);

            if (campus == null)
            {
                return null;
            }

            return MapPublicCampus(campus);
        }

        // ----------------------------------------------------
        // RESOLVE CAMPUS NAME
        // Accept a campus name or branch code.
        // A blank value defaults to the main campus.
        // ----------------------------------------------------

        private async Task<string> ResolveCampusNameAsync(
            string? requestedCampusName)
        {
            var campuses = await _context.Campuses
                .AsNoTracking()
                .OrderBy(c => c.Id)
                .ToListAsync();

            if (string.IsNullOrWhiteSpace(requestedCampusName))
            {
                var mainCampus = campuses.FirstOrDefault(c =>
                    string.Equals(
                        c.Name,
                        MainCampusName,
                        StringComparison.OrdinalIgnoreCase));

                return mainCampus?.Name
                    ?? campuses.FirstOrDefault()?.Name
                    ?? MainCampusName;
            }

            var requested = requestedCampusName.Trim();

            var matchedCampus = campuses.FirstOrDefault(c =>
                string.Equals(
                    c.Name,
                    requested,
                    StringComparison.OrdinalIgnoreCase)
                || string.Equals(
                    c.BranchCode,
                    requested,
                    StringComparison.OrdinalIgnoreCase));

            if (matchedCampus != null)
            {
                return matchedCampus.Name;
            }

            // Support the existing default value "Main Campus".
            if (string.Equals(
                requested,
                "Main Campus",
                StringComparison.OrdinalIgnoreCase))
            {
                var mainCampus = campuses.FirstOrDefault(c =>
                    string.Equals(
                        c.BranchCode,
                        "MS-HYD-01",
                        StringComparison.OrdinalIgnoreCase));

                return mainCampus?.Name
                    ?? campuses.FirstOrDefault()?.Name
                    ?? MainCampusName;
            }

            // Keep an unknown name so the validator below
            // can reject it instead of silently accepting it.
            return requested;
        }

        // ----------------------------------------------------
        // VALIDATE CAMPUS
        // Reject a campus that does not exist before saving.
        // ----------------------------------------------------

        private async Task<string> ResolveAndValidateCampusNameAsync(
            string? requestedCampusName)
        {
            var campusName =
                await ResolveCampusNameAsync(requestedCampusName);

            var exists = await _context.Campuses
                .AsNoTracking()
                .AnyAsync(c => c.Name == campusName);

            if (!exists)
            {
                var suppliedName =
                    string.IsNullOrWhiteSpace(requestedCampusName)
                        ? "(empty)"
                        : requestedCampusName.Trim();

                throw new ArgumentException(
                    $"Campus '{suppliedName}' was not found. " +
                    "Provide a valid campus name or branch code.",
                    nameof(requestedCampusName));
            }

            return campusName;
        }

        // ----------------------------------------------------
        // DTO MAPPING
        // ----------------------------------------------------

        private static ExpenseReadDto MapExpense(Expense e)
        {
            return new ExpenseReadDto
            {
                Id = e.Id,
                Title = e.Title,
                Category = e.Category,
                Amount = e.Amount,
                Date = e.Date,
                SpentBy = e.SpentBy,
                ReceiptNumber = e.ReceiptNumber,
                Description = e.Description,
                CampusName = e.CampusName
            };
        }

        private static DonationReadDto MapDonation(Donation d)
        {
            return new DonationReadDto
            {
                Id = d.Id,
                DonorName = d.DonorName,
                Amount = d.Amount,
                Date = d.Date,
                Purpose = d.Purpose,
                ReceiptNumber = d.ReceiptNumber,
                CampusName = d.CampusName
            };
        }

        private static CampusDto MapPublicCampus(Campus c)
        {
            return new CampusDto
            {
                Id = c.Id,
                Name = c.Name,
                BranchCode = c.BranchCode,
                City = c.City,
                State = c.State,
                StudentCapacity = c.StudentCapacity,
                CurrentStudents = c.CurrentStudents
            };
        }

        private static (int PageNumber, int PageSize) NormalizePage(
            int requestedPageNumber,
            int requestedPageSize)
        {
            var pageSize = requestedPageSize <= 0 ? 20 : Math.Min(requestedPageSize, 100);
            var pageNumber = requestedPageNumber <= 0 ? 1 : requestedPageNumber;
            pageNumber = Math.Min(pageNumber, int.MaxValue / pageSize);
            return (pageNumber, pageSize);
        }

        private static FinancePagedResult<T> CreatePage<T>(
            List<T> items,
            int totalCount,
            int pageNumber,
            int pageSize) => new()
        {
            Items = items,
            TotalCount = totalCount,
            PageNumber = pageNumber,
            PageSize = pageSize,
            TotalPages = (int)Math.Ceiling(totalCount / (double)pageSize)
        };
    }
}
