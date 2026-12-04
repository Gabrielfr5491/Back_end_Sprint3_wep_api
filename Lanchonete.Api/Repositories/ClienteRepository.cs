using Lanchonete.Api.Data;
using Lanchonete.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Lanchonete.Api.Repositories;

public interface IClienteRepository
{
    Task<Cliente?> Buscar(int id, CancellationToken ct);
    Task<Cliente?> BuscarEmail(string emailNormalizado, CancellationToken ct);
    Task Adicionar(Cliente cliente, CancellationToken ct);
}

public sealed class ClienteRepository(AppDbContext db) : IClienteRepository
{
    public Task<Cliente?> Buscar(int id, CancellationToken ct) =>
        db.Clientes.AsNoTracking().SingleOrDefaultAsync(c => c.Id == id, ct);
    public Task<Cliente?> BuscarEmail(string emailNormalizado, CancellationToken ct) =>
        db.Clientes.AsNoTracking().SingleOrDefaultAsync(c => c.EmailNormalizado == emailNormalizado, ct);
    public async Task Adicionar(Cliente cliente, CancellationToken ct)
    {
        db.Clientes.Add(cliente);
        await db.SaveChangesAsync(ct);
    }
}
