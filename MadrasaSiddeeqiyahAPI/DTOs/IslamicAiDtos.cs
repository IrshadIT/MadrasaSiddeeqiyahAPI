using System.ComponentModel.DataAnnotations;

namespace MadrasaSiddeeqiyahAPI.DTOs
{
    public sealed class IslamicAiTurnDto
    {
        [Required]
        [MaxLength(20)]
        public string Role { get; set; } = "user";

        [Required]
        [MaxLength(1500)]
        public string Content { get; set; } = string.Empty;
    }

    public sealed class IslamicAiQuestionRequest
    {
        [Required(ErrorMessage = "Please enter your Islamic studies question.")]
        [MinLength(2, ErrorMessage = "Question must be at least 2 characters long.")]
        [MaxLength(1200, ErrorMessage = "Question cannot exceed 1200 characters.")]
        public string Question { get; set; } = string.Empty;

        [MaxLength(60)]
        public string? Topic { get; set; }

        [MaxLength(30)]
        public string? Level { get; set; }

        [MaxLength(10)]
        public List<IslamicAiTurnDto>? History { get; set; }
    }

    public sealed class IslamicAiScriptBlockDto
    {
        public string Arabic { get; set; } = string.Empty;
        public string Transliteration { get; set; } = string.Empty;
        public string Translation { get; set; } = string.Empty;
        public string Reference { get; set; } = string.Empty;
    }

    public sealed class IslamicAiAnswerDto
    {
        public string Answer { get; set; } = string.Empty;
        public string Topic { get; set; } = string.Empty;
        public string Level { get; set; } = "Beginner";
        public string ProviderMode { get; set; } = "Built-in Islamic Scholar Engine (Free)";
        public bool UsedExternalAi { get; set; }
        public bool SafetyFiltered { get; set; }
        public IslamicAiScriptBlockDto? ScriptBlock { get; set; }
        public List<string> Citations { get; set; } = new();
        public List<string> StudyTips { get; set; } = new();
        public List<string> FollowUpSuggestions { get; set; } = new();
        public string Disclaimer { get; set; } =
            "Educational guidance from Quran and Sunnah sources. For personal jurisprudential rulings (Fatwa), consult a qualified Mufti or Madrasa scholar.";
    }

    public sealed class IslamicCurriculumModuleDto
    {
        public string Id { get; set; } = string.Empty;
        public string Title { get; set; } = string.Empty;
        public string ArabicTitle { get; set; } = string.Empty;
        public string Category { get; set; } = string.Empty;
        public string Level { get; set; } = string.Empty;
        public string Duration { get; set; } = string.Empty;
        public string Summary { get; set; } = string.Empty;
        public List<string> KeyPoints { get; set; } = new();
        public IslamicAiScriptBlockDto SampleScript { get; set; } = new();
        public List<string> Citations { get; set; } = new();
    }

    public sealed class IslamicQuizRequest
    {
        [MaxLength(60)]
        public string? Topic { get; set; }

        [MaxLength(30)]
        public string? Level { get; set; }

        [Range(1, 5)]
        public int Count { get; set; } = 3;
    }

    public sealed class IslamicQuizQuestionDto
    {
        public string Id { get; set; } = string.Empty;
        public string Topic { get; set; } = string.Empty;
        public string Level { get; set; } = string.Empty;
        public string Question { get; set; } = string.Empty;
        public List<string> Options { get; set; } = new();
        public int CorrectIndex { get; set; }
        public string Explanation { get; set; } = string.Empty;
        public string Citation { get; set; } = string.Empty;
    }

    public sealed class IslamicQuizResponseDto
    {
        public string Topic { get; set; } = string.Empty;
        public string Level { get; set; } = string.Empty;
        public List<IslamicQuizQuestionDto> Questions { get; set; } = new();
    }
}
