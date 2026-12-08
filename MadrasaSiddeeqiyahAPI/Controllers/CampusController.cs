using MadrasaSiddeeqiyahAPI.DTOs;
using MadrasaSiddeeqiyahAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace MadrasaSiddeeqiyahAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class CampusController : ControllerBase
    {
        private readonly IFinanceService _financeService;

        public CampusController(IFinanceService financeService)
        {
            _financeService = financeService;
        }

        /// <summary>
        /// List public campus name, code, city, state, capacity, and enrollment.
        /// </summary>
        [HttpGet]
        public async Task<ActionResult<IEnumerable<CampusDto>>> GetCampuses()
        {
            var campuses = await _financeService.GetCampusesAsync();
            return Ok(campuses);
        }

        /// <summary>
        /// Get specific campus by ID.
        /// </summary>
        [HttpGet("{id}")]
        public async Task<ActionResult<CampusDto>> GetCampus(int id)
        {
            var campus = await _financeService.GetCampusByIdAsync(id);
            if (campus == null) return NotFound();
            return Ok(campus);
        }

        /// <summary>
        /// Provision an explicitly supplied real campus record. Derived finance totals and
        /// optional public contact information are not accepted from the request.
        /// </summary>
        [HttpPost]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<CampusDto>> CreateCampus([FromBody] CampusCreateDto dto)
        {
            try
            {
                var campus = await _financeService.CreateCampusAsync(dto);
                return CreatedAtAction(nameof(GetCampus), new { id = campus.Id }, campus);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return Conflict(new { message = ex.Message });
            }
        }
    }
}
