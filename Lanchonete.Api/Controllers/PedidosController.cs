using System.ComponentModel.DataAnnotations;
using Lanchonete.Api.DTOs;
using Lanchonete.Api.Models;
using Lanchonete.Api.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Lanchonete.Api.Controllers;

[ApiController, Route("api/pedidos")]
public sealed class PedidosController(PedidoService service) : ControllerBase
{
    [HttpPost, EnableRateLimiting("pedidos")]
    [ProducesResponseType<PedidoSaida>(201)]
    public async Task<ActionResult<PedidoSaida>> Criar(PedidoEntrada dto, CancellationToken ct)
    {
        var sessao = await HttpContext.AuthenticateAsync(ClienteSessao.Esquema);
        var pedido = await service.Criar(dto, ClienteSessao.Id(sessao.Principal), ct);
        return CreatedAtAction(nameof(Buscar), new { id = pedido.Id }, pedido);
    }

    [HttpGet, Authorize(Roles = "Admin")]
    public Task<IReadOnlyList<PedidoSaida>> Listar(CancellationToken ct,
        [FromQuery, Range(1, 10000)] int pagina = 1, [FromQuery, Range(1, 100)] int limite = 10) =>
        service.Listar(pagina, limite, ct);

    [HttpGet("{id:int}"), Authorize(Roles = "Admin")]
    public Task<PedidoSaida> Buscar(int id, CancellationToken ct) => service.Buscar(id, ct);

    [HttpPut("{id:int}"), Authorize(Roles = "Admin")]
    public Task<PedidoSaida> Atualizar(int id, AtualizarPedidoEntrada dto, CancellationToken ct) =>
        service.AlterarStatus(id, dto.Status, ct);

    [HttpDelete("{id:int}"), Authorize(Roles = "Admin")]
    [ProducesResponseType(204)]
    public async Task<IActionResult> Cancelar(int id, CancellationToken ct)
    {
        await service.AlterarStatus(id, StatusPedido.Cancelado, ct);
        return NoContent();
    }
}
