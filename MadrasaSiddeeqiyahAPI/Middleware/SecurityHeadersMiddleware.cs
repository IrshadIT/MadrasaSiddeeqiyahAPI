namespace MadrasaSiddeeqiyahAPI.Middleware
{
    public sealed class SecurityHeadersMiddleware
    {
        private readonly RequestDelegate _next;
        private readonly IWebHostEnvironment _environment;

        public SecurityHeadersMiddleware(RequestDelegate next, IWebHostEnvironment environment)
        {
            _next = next;
            _environment = environment;
        }

        public async Task InvokeAsync(HttpContext context)
        {
            context.Response.OnStarting(() =>
            {
                var headers = context.Response.Headers;
                headers.TryAdd("X-Content-Type-Options", "nosniff");
                headers.TryAdd("X-Frame-Options", "DENY");
                headers.TryAdd("Referrer-Policy", "strict-origin-when-cross-origin");
                headers.TryAdd("X-Permitted-Cross-Domain-Policies", "none");
                headers.TryAdd("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");

                var isSwaggerPath = _environment.IsDevelopment() &&
                    context.Request.Path.StartsWithSegments("/swagger");

                if (!isSwaggerPath)
                {
                    headers.TryAdd(
                        "Content-Security-Policy",
                        "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
                }

                if (context.Request.Path.StartsWithSegments("/api/auth", StringComparison.OrdinalIgnoreCase) ||
                    context.Request.Path.StartsWithSegments("/api/IslamicAi", StringComparison.OrdinalIgnoreCase))
                {
                    headers["Cache-Control"] = "no-store, no-cache, must-revalidate";
                    headers["Pragma"] = "no-cache";
                }

                return Task.CompletedTask;
            });

            await _next(context);
        }
    }
}
