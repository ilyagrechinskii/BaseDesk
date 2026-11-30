using Backend.Contracts.Common;
using Microsoft.AspNetCore.Diagnostics;
using System.Diagnostics;

namespace Backend.Infrastructure;

public sealed class GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger)
    : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        
        logger.LogError(
            exception,
            "Unhandled exception. TraceId={TraceId}, Path={Path}, Method={Method}",
            Activity.Current?.Id ?? httpContext.TraceIdentifier,
            httpContext.Request.Path,
            httpContext.Request.Method);


        httpContext.Response.StatusCode = StatusCodes.Status500InternalServerError;
        await httpContext.Response.WriteAsJsonAsync(
            new ErrorResponse(
                "internal_error",
                "Внутренняя ошибка сервера. Попробуйте позже.",
                null),
            cancellationToken);

        return true;
    }
}