using Lanchonete.Api.DTOs;
using Lanchonete.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Lanchonete.Api.Controllers;

[ApiController, Route("api/auth")]
public sealed class AuthController(AuthService auth) : ControllerBase
{
    [HttpPost("login"), EnableRateLimiting("login")]
    [ProducesResponseType<LoginSaida>(200), ProducesResponseType<ProblemDetails>(401)]
    public ActionResult<LoginSaida> Login(LoginEntrada dto)
    {
        Response.Headers.CacheControl = "no-store";
        var token = auth.Entrar(dto);
        if (token is null) return Problem(statusCode: 401, detail: "Usuário ou senha inválidos.");
        return Ok(token);
    }
}
