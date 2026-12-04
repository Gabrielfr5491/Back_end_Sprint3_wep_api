using System.ComponentModel.DataAnnotations;
using Lanchonete.Api.DTOs;
using Lanchonete.Api.Models;
using Lanchonete.Api.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Lanchonete.Api.Controllers;

[ApiController, Route("api/clientes")]
public sealed class ClientesController(ClienteService clientes, PedidoService pedidos) : ControllerBase
{
    [HttpPost, EnableRateLimiting("cadastro-cliente")]
    [ProducesResponseType<ClienteSaida>(201)]
    public async Task<ActionResult<ClienteSaida>> Criar(CriarClienteEntrada dto, CancellationToken ct)
    {
        var cliente = await clientes.Criar(dto, ct);
        await EntrarNaSessao(cliente);
        return CreatedAtAction(nameof(Perfil), ClienteService.Saida(cliente));
    }

    [HttpPost("login"), EnableRateLimiting("login-cliente")]
    public async Task<ActionResult<ClienteSaida>> Login(LoginClienteEntrada dto, CancellationToken ct)
    {
        var cliente = await clientes.Entrar(dto, ct);
        await EntrarNaSessao(cliente);
        return Ok(ClienteService.Saida(cliente));
    }

    [HttpPost("sair"), Authorize(AuthenticationSchemes = ClienteSessao.Esquema, Roles = ClienteSessao.Perfil)]
    public async Task<IActionResult> Sair()
    {
        await HttpContext.SignOutAsync(ClienteSessao.Esquema);
        return NoContent();
    }

    [HttpGet("perfil"), Authorize(AuthenticationSchemes = ClienteSessao.Esquema, Roles = ClienteSessao.Perfil)]
    public async Task<ActionResult<ClienteSaida>> Perfil(CancellationToken ct)
    {
        var id = ClienteSessao.Id(User);
        if (id is null) return Unauthorized();
        var cliente = await clientes.Buscar(id.Value, ct);
        return cliente is null ? Unauthorized() : Ok(ClienteService.Saida(cliente));
    }

    [HttpGet("pedidos"), Authorize(AuthenticationSchemes = ClienteSessao.Esquema, Roles = ClienteSessao.Perfil)]
    public async Task<ActionResult<IReadOnlyList<PedidoSaida>>> Historico(CancellationToken ct,
        [FromQuery, Range(1, 10000)] int pagina = 1, [FromQuery, Range(1, 100)] int limite = 12)
    {
        var id = ClienteSessao.Id(User);
        return id is null ? Unauthorized() : Ok(await pedidos.ListarDoCliente(id.Value, pagina, limite, ct));
    }

    private Task EntrarNaSessao(Cliente cliente) =>
        HttpContext.SignInAsync(ClienteSessao.Esquema, ClienteSessao.Principal(cliente));
}
