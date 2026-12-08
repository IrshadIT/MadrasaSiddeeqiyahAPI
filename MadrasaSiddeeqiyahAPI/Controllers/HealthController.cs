using MadrasaSiddeeqiyahAPI.Data;
using MadrasaSiddeeqiyahAPI.DTOs;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace MadrasaSiddeeqiyahAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class HealthController : ControllerBase
    {
        private readonly AppDbContext _context;

        public HealthController(AppDbContext context)
        {
            _context = context;
        }

        /// <summary>
        /// Check API readiness without disclosing infrastructure details.
        /// </summary>
        [HttpGet]
        public async Task<ActionResult<HealthCheckResponseDto>> GetHealth()
        {
            var dbHealthy = false;
            try
            {
                dbHealthy = await _context.Database.CanConnectAsync();
            }
            catch
            {
                dbHealthy = false;
            }

            var response = new HealthCheckResponseDto
            {
                Status = dbHealthy ? "Healthy" : "Degraded"
            };

            if (!dbHealthy)
            {
                return StatusCode(503, response);
            }

            return Ok(response);
        }
    }
}
