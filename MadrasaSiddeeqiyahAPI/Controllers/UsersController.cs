using MadrasaSiddeeqiyahAPI.Data;
using MadrasaSiddeeqiyahAPI.DTOs;
using MadrasaSiddeeqiyahAPI.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Collections.Generic;
using System.Linq;
using System.Security.Claims;
using System.Data;

namespace MadrasaSiddeeqiyahAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "Admin")]
    public class UsersController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly IPasswordHasher<User> _passwordHasher;

        public UsersController(AppDbContext context, IPasswordHasher<User> passwordHasher)
        {
            _context = context;
            _passwordHasher = passwordHasher;
        }

        [HttpGet]
        public ActionResult<IEnumerable<UserReadDto>> GetUsers()
        {
            var users = _context.Users
                .Select(user => new UserReadDto
                {
                    Id = user.Id,
                    Username = user.Username,
                    Role = user.Role,
                    IsActive = user.IsActive,
                    CreatedAt = user.CreatedAt
                })
                .ToList();

            return Ok(users);
        }

        [HttpGet("{id}")]
        public ActionResult<UserReadDto> GetUser(int id)
        {
            var user = _context.Users.Find(id);
            if (user == null)
            {
                return NotFound();
            }

            return Ok(new UserReadDto
            {
                Id = user.Id,
                Username = user.Username,
                Role = user.Role,
                IsActive = user.IsActive,
                CreatedAt = user.CreatedAt
            });
        }

        [HttpPost]
        public ActionResult<UserReadDto> CreateUser([FromBody] UserCreateDto createDto)
        {
            if (createDto == null)
            {
                return BadRequest(new { message = "User details are required." });
            }

            var username = createDto.Username?.Trim();
            if (string.IsNullOrWhiteSpace(username) || username.Length is < 3 or > 64 || username.Any(char.IsControl) || username.Any(char.IsWhiteSpace))
            {
                return BadRequest(new { message = "Username must be 3 to 64 characters without whitespace or control characters." });
            }

            if (!IsValidPassword(createDto.Password))
            {
                return BadRequest(new { message = "Password must be at least 12 characters long." });
            }

            if (!TryNormalizeRole(createDto.Role, out var role))
            {
                return BadRequest(new { message = "Role must be either User or Admin." });
            }

            if (_context.Users.Any(u => u.Username == username))
            {
                return Conflict(new { message = "Username already exists." });
            }

            var user = new User
            {
                Username = username,
                Role = role,
                IsActive = true,
                SecurityStamp = Guid.NewGuid(),
                CreatedAt = DateTime.UtcNow
            };

            user.PasswordHash = _passwordHasher.HashPassword(user, createDto.Password);
            _context.Users.Add(user);
            _context.SaveChanges();

            return CreatedAtAction(nameof(GetUser), new { id = user.Id }, new UserReadDto
            {
                Id = user.Id,
                Username = user.Username,
                Role = user.Role,
                IsActive = user.IsActive,
                CreatedAt = user.CreatedAt
            });
        }

        [HttpPut("{id}")]
        public IActionResult UpdateUser(int id, [FromBody] UserUpdateDto updateDto)
        {
            if (updateDto == null)
            {
                return BadRequest(new { message = "User update details are required." });
            }

            var hasRoleUpdate = !string.IsNullOrWhiteSpace(updateDto.Role);
            string normalizedRole = string.Empty;
            if (hasRoleUpdate && !TryNormalizeRole(updateDto.Role, out normalizedRole))
            {
                return BadRequest(new { message = "Role must be either User or Admin." });
            }

            var hasPasswordUpdate = !string.IsNullOrWhiteSpace(updateDto.Password);
            if (hasPasswordUpdate && !IsValidPassword(updateDto.Password))
            {
                return BadRequest(new { message = "Password must be at least 12 characters long." });
            }

            using var transaction = _context.Database.IsRelational()
                ? _context.Database.BeginTransaction(IsolationLevel.Serializable)
                : null;

            var user = _context.Users.Find(id);
            if (user == null)
            {
                return NotFound();
            }

            var nextRole = hasRoleUpdate ? normalizedRole : user.Role;
            var nextIsActive = updateDto.IsActive ?? user.IsActive;
            var roleChanges = !string.Equals(user.Role, nextRole, StringComparison.Ordinal);
            var activeStateChanges = user.IsActive != nextIsActive;
            var currentUsername = User.FindFirstValue(ClaimTypes.Name) ?? User.Identity?.Name;
            var isCurrentAccount = string.Equals(currentUsername, user.Username, StringComparison.OrdinalIgnoreCase);

            if (isCurrentAccount && (activeStateChanges && !nextIsActive || roleChanges && !IsAdmin(nextRole)))
            {
                return Conflict(new { message = "You cannot disable or demote the account used for this request." });
            }

            var removesActiveAdmin = user.IsActive && IsAdmin(user.Role) &&
                (!nextIsActive || !IsAdmin(nextRole));
            if (removesActiveAdmin && CountActiveAdminsExcept(user.Id) == 0)
            {
                return Conflict(new { message = "The last active administrator cannot be disabled or demoted." });
            }

            user.Role = nextRole;
            user.IsActive = nextIsActive;

            if (hasPasswordUpdate)
            {
                user.PasswordHash = _passwordHasher.HashPassword(user, updateDto.Password!);
            }

            if (roleChanges || activeStateChanges || hasPasswordUpdate)
            {
                user.SecurityStamp = Guid.NewGuid();
            }

            _context.SaveChanges();
            transaction?.Commit();
            return NoContent();
        }

        [HttpDelete("{id}")]
        public IActionResult DeleteUser(int id)
        {
            using var transaction = _context.Database.IsRelational()
                ? _context.Database.BeginTransaction(IsolationLevel.Serializable)
                : null;

            var user = _context.Users.Find(id);
            if (user == null)
            {
                return NotFound();
            }

            var currentUsername = User.FindFirstValue(ClaimTypes.Name) ?? User.Identity?.Name;
            if (!string.IsNullOrWhiteSpace(currentUsername) &&
                string.Equals(currentUsername, user.Username, StringComparison.OrdinalIgnoreCase))
            {
                return Conflict(new { message = "You cannot delete the account used for this request." });
            }

            if (user.IsActive && IsAdmin(user.Role) && CountActiveAdminsExcept(user.Id) == 0)
            {
                return Conflict(new { message = "The last active administrator cannot be deleted." });
            }

            _context.Users.Remove(user);
            _context.SaveChanges();
            transaction?.Commit();
            return NoContent();
        }

        private int CountActiveAdminsExcept(int userId) =>
            _context.Users.Count(u => u.Id != userId && u.IsActive && u.Role == "Admin");

        private static bool IsAdmin(string? role) =>
            string.Equals(role, "Admin", StringComparison.OrdinalIgnoreCase);

        private static bool IsValidPassword(string? password) =>
            !string.IsNullOrWhiteSpace(password) && password.Length is >= 12 and <= 1024;

        private static bool TryNormalizeRole(string? role, out string normalizedRole)
        {
            if (string.IsNullOrWhiteSpace(role) || string.Equals(role.Trim(), "User", StringComparison.OrdinalIgnoreCase))
            {
                normalizedRole = "User";
                return true;
            }

            if (string.Equals(role.Trim(), "Admin", StringComparison.OrdinalIgnoreCase))
            {
                normalizedRole = "Admin";
                return true;
            }

            normalizedRole = string.Empty;
            return false;
        }
    }
}
