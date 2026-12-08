using MadrasaSiddeeqiyahAPI.DTOs;
using MadrasaSiddeeqiyahAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using System.Security.Claims;

namespace MadrasaSiddeeqiyahAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public sealed class IslamicAiController : ControllerBase
    {
        private readonly IIslamicAiTutorService _aiTutorService;

        public IslamicAiController(IIslamicAiTutorService aiTutorService)
        {
            _aiTutorService = aiTutorService;
        }

        /// <summary>
        /// Authenticated Islamic Education AI Tutor endpoint for students, teachers, and administrators.
        /// Protected by per-user rate limiting keyed by authenticated UserId from JWT claims,
        /// with IP-level protection as an additional fallback layer.
        /// </summary>
        [HttpPost("ask")]
        [Authorize(Roles = "User,Student,Teacher,Admin")]
        [EnableRateLimiting("ai-tutor-per-user")]
        public async Task<ActionResult<IslamicAiAnswerDto>> Ask(
            [FromBody] IslamicAiQuestionRequest request,
            CancellationToken cancellationToken)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            var answer = await _aiTutorService.AskAsync(request, userId, cancellationToken);
            return Ok(answer);
        }

        /// <summary>
        /// Public curriculum catalogue. No private records; intended as public educational content.
        /// </summary>
        [HttpGet("curriculum")]
        [AllowAnonymous]
        public ActionResult<IReadOnlyList<IslamicCurriculumModuleDto>> GetCurriculum()
        {
            return Ok(_aiTutorService.GetCurriculum());
        }

        /// <summary>
        /// Interactive Islamic Knowledge Quiz generator by topic and level.
        /// </summary>
        [HttpPost("quiz")]
        [Authorize(Roles = "User,Student,Teacher,Admin")]
        [EnableRateLimiting("ai-tutor-per-user")]
        public ActionResult<IslamicQuizResponseDto> GenerateQuiz([FromBody] IslamicQuizRequest request)
        {
            return Ok(_aiTutorService.GenerateQuiz(request ?? new IslamicQuizRequest()));
        }
    }
}
