using MadrasaSiddeeqiyahAPI.DTOs;
using MadrasaSiddeeqiyahAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace MadrasaSiddeeqiyahAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [AllowAnonymous]
    public sealed class IslamicAiController : ControllerBase
    {
        private readonly IIslamicAiTutorService _aiTutorService;

        public IslamicAiController(IIslamicAiTutorService aiTutorService)
        {
            _aiTutorService = aiTutorService;
        }

        /// <summary>
        /// Public Islamic Education AI Tutor endpoint for students and visitors.
        /// Protected by rate limiting and input/prompt-injection guardrails.
        /// </summary>
        [HttpPost("ask")]
        [EnableRateLimiting("ai-tutor")]
        public async Task<ActionResult<IslamicAiAnswerDto>> Ask(
            [FromBody] IslamicAiQuestionRequest request,
            CancellationToken cancellationToken)
        {
            var answer = await _aiTutorService.AskAsync(request, cancellationToken);
            return Ok(answer);
        }

        /// <summary>
        /// Structured Islamic Education curriculum modules (Quran, Tajweed, Fiqh, Hadith, Seerah, Duas, Hifz).
        /// </summary>
        [HttpGet("curriculum")]
        public ActionResult<IReadOnlyList<IslamicCurriculumModuleDto>> GetCurriculum()
        {
            return Ok(_aiTutorService.GetCurriculum());
        }

        /// <summary>
        /// Interactive Islamic Knowledge Quiz generator by topic and level.
        /// </summary>
        [HttpPost("quiz")]
        [EnableRateLimiting("ai-tutor")]
        public ActionResult<IslamicQuizResponseDto> GenerateQuiz([FromBody] IslamicQuizRequest request)
        {
            return Ok(_aiTutorService.GenerateQuiz(request ?? new IslamicQuizRequest()));
        }
    }
}
