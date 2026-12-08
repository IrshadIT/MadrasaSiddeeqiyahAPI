using FluentValidation;
using MadrasaSiddeeqiyahAPI.DTOs;
using MadrasaSiddeeqiyahAPI.Services;

namespace MadrasaSiddeeqiyahAPI.Validators
{
    public class StudentUpdateDtoValidator : AbstractValidator<StudentUpdateDto>
    {
        public StudentUpdateDtoValidator()
        {
            RuleFor(x => x.FullName).NotEmpty().MaximumLength(100);
            RuleFor(x => x.FatherName).NotEmpty().MaximumLength(100);
            RuleFor(x => x.Phone).NotEmpty().Matches(@"^\d{10}$").WithMessage("Phone number must be exactly 10 digits.");
            RuleFor(x => x.Course).NotEmpty();
            RuleFor(x => x.AadhaarNumber)
                .Must(Services.AadhaarValidator.IsValidForStorage)
                .WithMessage("Aadhaar must be empty, masked, or pass format and checksum validation.");
            RuleFor(x => x.Status).NotEmpty().Must(StudentStatuses.IsValid)
                .WithMessage("Status must be Pending, Approved, or Rejected.");
        }
    }
}
