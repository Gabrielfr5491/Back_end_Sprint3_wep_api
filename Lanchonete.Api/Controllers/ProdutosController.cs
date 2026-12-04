using Lanchonete.Api.DTOs;
using Lanchonete.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Lanchonete.Api.Controllers;

[ApiController, Route("api/produtos")]
public sealed class ProdutosController(ProdutoService service) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<ProdutoSaida>> Listar(CancellationToken ct) =>
        service.Listar(User.IsInRole("Admin"), ct);

    [HttpGet("{id:int}")]
    [ProducesResponseType<ProdutoSaida>(200), ProducesResponseType<ProblemDetails>(404)]
    public Task<ProdutoSaida> Buscar(int id, CancellationToken ct) =>
        service.Buscar(id, User.IsInRole("Admin"), ct);

    [HttpPost, Authorize(Roles = "Admin")]
    [ProducesResponseType<ProdutoSaida>(201)]
    public async Task<ActionResult<ProdutoSaida>> Criar(ProdutoEntrada dto, CancellationToken ct)
    {
        var produto = await service.Criar(dto, ct);
        return CreatedAtAction(nameof(Buscar), new { id = produto.Id }, produto);
    }

    [HttpPut("{id:int}"), Authorize(Roles = "Admin")]
    public Task<ProdutoSaida> Atualizar(int id, ProdutoEntrada dto, CancellationToken ct) =>
        service.Atualizar(id, dto, ct);

    [HttpDelete("{id:int}"), Authorize(Roles = "Admin")]
    [ProducesResponseType(204)]
    public async Task<IActionResult> Remover(int id, CancellationToken ct)
    {
        await service.Remover(id, ct);
        return NoContent();
    }
}
