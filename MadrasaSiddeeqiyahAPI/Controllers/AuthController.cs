using System;
using System.Linq;
using System.Security.Claims;
using MadrasaSiddeeqiyahAPI.Data;
using MadrasaSiddeeqiyahAPI.DTOs;
using MadrasaSiddeeqiyahAPI.Models;
using MadrasaSiddeeqiyahAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;

namespace MadrasaSiddeeqiyahAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class AuthController : ControllerBase
    {
        private readonly IConfiguration _configuration;
        private readonly AppDbContext _context;
        private readonly IPasswordHasher<User> _passwordHasher;

       [Authorize]
[EnableRateLimiting("password-change")]
[HttpPost("change-password")]
public IActionResult ChangePassword(
    [FromBody] ChangePasswordDto request)
{
    if (request == null ||
        string.IsNullOrWhiteSpace(request.CurrentPassword) ||
        string.IsNullOrWhiteSpace(request.NewPassword) ||
        request.CurrentPassword.Length > 1024)
    {
        return BadRequest(new
        {
            message = "Current and new passwords are required."
        });
    }

    if (request.NewPassword.Length is < 12 or > 1024)
    {
        return BadRequest(new
        {
            message = "New password must be at least 12 characters long."
        });
    }

    if (request.CurrentPassword == request.NewPassword)
    {
        return BadRequest(new
        {
            message = "New password must be different."
        });
    }

    var username = User.Identity?.Name;

    if (string.IsNullOrWhiteSpace(username))
    {
        return Unauthorized();
    }

    var user = _context.Users.SingleOrDefault(
        u => u.Username == username);

    if (user == null ||
        string.IsNullOrWhiteSpace(user.PasswordHash))
    {
        return Unauthorized();
    }

    var verification = _passwordHasher.VerifyHashedPassword(
        user,
        user.PasswordHash,
        request.CurrentPassword);

    if (verification == PasswordVerificationResult.Failed)
    {
        return Unauthorized(new
        {
            message = "Current password is incorrect."
        });
    }

    user.PasswordHash = _passwordHasher.HashPassword(
        user,
        request.NewPassword);
    user.SecurityStamp = Guid.NewGuid();

    _context.SaveChanges();

    return Ok(new
    {
        message = "Password changed successfully."
    });
}

        public AuthController(
            IConfiguration configuration,
            AppDbContext context,
            IPasswordHasher<User> passwordHasher)
        {
            _configuration = configuration;
            _context = context;
            _passwordHasher = passwordHasher;
        }

        // ----------------------------------------------------
        // POST: api/Auth/login
        // Allows a user to authenticate and receive a JWT.
        // ----------------------------------------------------

        [HttpPost("login")]
        [EnableRateLimiting("login")]
        public IActionResult Login([FromBody] LoginDto loginDto)
        {
            if (loginDto == null ||
                string.IsNullOrWhiteSpace(loginDto.Username) ||
                loginDto.Username.Length > 64 ||
                string.IsNullOrWhiteSpace(loginDto.Password) ||
                loginDto.Password.Length > 1024)
            {
                return Unauthorized(new
                {
                    message = "Invalid username or password."
                });
            }

            var username = loginDto.Username.Trim();

            var user = _context.Users.SingleOrDefault(
                u => u.Username == username);

            // Return the same response for an unknown username
            // and an incorrect password.
            if (user == null || !user.IsActive ||
                string.IsNullOrWhiteSpace(user.PasswordHash))
            {
                return Unauthorized(new
                {
                    message = "Invalid username or password."
                });
            }

            var verificationResult =
                _passwordHasher.VerifyHashedPassword(
                    user,
                    user.PasswordHash,
                    loginDto.Password);

            if (verificationResult == PasswordVerificationResult.Failed)
            {
                return Unauthorized(new
                {
                    message = "Invalid username or password."
                });
            }

            // SuccessRehashNeeded is also a successful verification.
            // The password hasher can be used to upgrade the hash
            // when needed.
            if (verificationResult ==
                PasswordVerificationResult.SuccessRehashNeeded)
            {
                user.PasswordHash =
                    _passwordHasher.HashPassword(
                        user,
                        loginDto.Password);

                _context.SaveChanges();
            }

            var token = GenerateJwtToken(
                user.Id,
                user.Username,
                user.Role,
                user.SecurityStamp);

            return Ok(new { token });
        }

        // ----------------------------------------------------
        // POST: api/Auth/register
        // Public registration for standard User accounts only.
        // Admin and Teacher roles require an authorized administrative
        // provisioning operation separate from public registration.
        // ----------------------------------------------------

        [HttpPost("register")]
        public IActionResult Register(
            [FromBody] RegisterDto registerDto)
        {
            if (registerDto == null)
            {
                return BadRequest(new
                {
                    message = "Registration details are required."
                });
            }

            var username = registerDto.Username?.Trim();

            if (string.IsNullOrWhiteSpace(username) ||
                username.Length is < 3 or > 64 ||
                username.Any(char.IsWhiteSpace) || username.Any(char.IsControl))
            {
                return BadRequest(new
                {
                    message = "Username is required."
                });
            }

            if (string.IsNullOrWhiteSpace(registerDto.Password) ||
                registerDto.Password.Length is < 12 or > 1024)
            {
                return BadRequest(new
                {
                    message = "Password must be at least 12 characters long."
                });
            }

            // Public registration can only create standard User accounts.
            // Admin and Teacher roles require an authorized administrative
            // provisioning operation separate from public registration.
            // Client-submitted role values are ignored; any attempt to
            // self-assign a privileged role is rejected.
            var requestedRole = registerDto.Role?.Trim();
            if (!string.IsNullOrWhiteSpace(requestedRole) &&
                !requestedRole.Equals("User", StringComparison.OrdinalIgnoreCase))
            {
                return BadRequest(new
                {
                    message = "Public registration only supports the User role."
                });
            }

            var role = "User";

            if (_context.Users.Any(u => u.Username == username))
            {
                return Conflict(new
                {
                    message = "Username already exists."
                });
            }

            var user = new User
            {
                Username = username,
                Role = role,
                IsActive = true,
                SecurityStamp = Guid.NewGuid(),
                CreatedAt = DateTime.UtcNow
            };

            user.PasswordHash =
                _passwordHasher.HashPassword(
                    user,
                    registerDto.Password);

            _context.Users.Add(user);
            _context.SaveChanges();

            return StatusCode(201, new
            {
                user.Username,
                user.Role
            });
        }

        // ----------------------------------------------------
        // GET: api/Auth/profile
        // Returns the authenticated user's basic profile.
        // ----------------------------------------------------

        [Authorize]
        [HttpGet("profile")]
        public IActionResult Profile()
        {
            var username =
                User.Identity?.Name ?? string.Empty;

            var role =
                User.FindFirst(ClaimTypes.Role)?.Value
                ?? string.Empty;

            return Ok(new
            {
                Username = username,
                Role = role
            });
        }

        // ----------------------------------------------------
        // Creates a signed JWT using secure configuration.
        // The token expires after 30 minutes.
        // ----------------------------------------------------

        private string GenerateJwtToken(
            int userId,
            string username,
            string role,
            Guid securityStamp)
        {
            var jwtSettings =
                _configuration.GetSection("JwtSettings");

            var encodedKey = jwtSettings["Key"];
            var issuer = jwtSettings["Issuer"];
            var audience = jwtSettings["Audience"];

            if (string.IsNullOrWhiteSpace(encodedKey) ||
                string.IsNullOrWhiteSpace(issuer) ||
                string.IsNullOrWhiteSpace(audience))
            {
                throw new InvalidOperationException(
                    "JWT configuration is incomplete.");
            }

            byte[] key;

            try
            {
                key = Convert.FromBase64String(encodedKey);
            }
            catch (FormatException ex)
            {
                throw new InvalidOperationException(
                    "JwtSettings:Key must be Base64 encoded.",
                    ex);
            }

            if (key.Length < 32)
            {
                throw new InvalidOperationException(
                    "JwtSettings:Key must contain at least 32 random bytes.");
            }

            var tokenDescriptor = new SecurityTokenDescriptor
            {
                Issuer = issuer,
                Audience = audience,

                Subject = new ClaimsIdentity(new[]
                {
                    new Claim(ClaimTypes.NameIdentifier, userId.ToString(System.Globalization.CultureInfo.InvariantCulture)),
                    new Claim(ClaimTypes.Name, username),
                    new Claim(ClaimTypes.Role, role),
                    new Claim(SecurityClaimTypes.SecurityStamp, securityStamp.ToString("D"))
                }),

                Expires = DateTime.UtcNow.AddMinutes(30),

                SigningCredentials = new SigningCredentials(
                    new SymmetricSecurityKey(key),
                    SecurityAlgorithms.HmacSha256Signature)
            };

            var tokenHandler =
                new JwtSecurityTokenHandler();

            var token =
                tokenHandler.CreateToken(tokenDescriptor);

            return tokenHandler.WriteToken(token);
        }
    }
}
