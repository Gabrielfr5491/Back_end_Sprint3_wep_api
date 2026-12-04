using Lanchonete.Api.Data;
using Lanchonete.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Lanchonete.Api.Repositories;

public interface IProdutoRepository
{
    Task<List<Produto>> Listar(bool incluirInativos, CancellationToken ct);
    Task<Produto?> Buscar(int id, bool rastrear, CancellationToken ct);
    Task<List<Produto>> BuscarDisponiveis(int[] ids, CancellationToken ct);
    Task Adicionar(Produto produto, CancellationToken ct);
    Task Salvar(CancellationToken ct);
}

public sealed class ProdutoRepository(AppDbContext db) : IProdutoRepository
{
    public Task<List<Produto>> Listar(bool incluirInativos, CancellationToken ct) =>
        db.Produtos.AsNoTracking().Where(p => !p.Excluido && (incluirInativos || p.Ativo))
            .OrderBy(p => p.Categoria).ThenBy(p => p.Nome).ToListAsync(ct);
    public Task<Produto?> Buscar(int id, bool rastrear, CancellationToken ct) =>
        (rastrear ? db.Produtos.AsTracking() : db.Produtos.AsNoTracking())
            .FirstOrDefaultAsync(p => p.Id == id && !p.Excluido, ct);
    public Task<List<Produto>> BuscarDisponiveis(int[] ids, CancellationToken ct) =>
        db.Produtos.AsNoTracking().Where(p => Enumerable.Contains(EF.Constant(ids), p.Id) && p.Ativo && !p.Excluido).ToListAsync(ct);
    public async Task Adicionar(Produto produto, CancellationToken ct)
    {
        db.Produtos.Add(produto);
        await Salvar(ct);
    }
    public async Task Salvar(CancellationToken ct) => await db.SaveChangesAsync(ct);
}

public interface IPedidoRepository
{
    Task<List<Pedido>> Listar(int pagina, int limite, CancellationToken ct);
    Task<List<Pedido>> ListarDoCliente(int clienteId, int pagina, int limite, CancellationToken ct);
    Task<Pedido?> Buscar(int id, bool rastrear, CancellationToken ct);
    Task Adicionar(Pedido pedido, CancellationToken ct);
    Task Salvar(CancellationToken ct);
}

public sealed class PedidoRepository(AppDbContext db) : IPedidoRepository
{
    public Task<List<Pedido>> Listar(int pagina, int limite, CancellationToken ct) =>
        db.Pedidos.AsNoTracking().Include(p => p.Itens).OrderByDescending(p => p.Id)
            .Skip((pagina - 1) * limite).Take(limite).ToListAsync(ct);
    public Task<List<Pedido>> ListarDoCliente(int clienteId, int pagina, int limite, CancellationToken ct) =>
        db.Pedidos.AsNoTracking().Where(p => p.ClienteId == clienteId).Include(p => p.Itens)
            .OrderByDescending(p => p.Id).Skip((pagina - 1) * limite).Take(limite).ToListAsync(ct);
    public Task<Pedido?> Buscar(int id, bool rastrear, CancellationToken ct) =>
        (rastrear ? db.Pedidos.AsTracking() : db.Pedidos.AsNoTracking())
            .Include(p => p.Itens).FirstOrDefaultAsync(p => p.Id == id, ct);
    public async Task Adicionar(Pedido pedido, CancellationToken ct)
    {
        db.Pedidos.Add(pedido);
        await Salvar(ct);
    }
    public async Task Salvar(CancellationToken ct) => await db.SaveChangesAsync(ct);
}
