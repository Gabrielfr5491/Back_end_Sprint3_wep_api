using Lanchonete.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Lanchonete.Api.Data;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Produto> Produtos => Set<Produto>();
    public DbSet<Pedido> Pedidos => Set<Pedido>();
    public DbSet<Cliente> Clientes => Set<Cliente>();
    public DbSet<ItemPedido> ItensPedido => Set<ItemPedido>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        var produtos = model.Entity<Produto>();
        produtos.Property(p => p.Nome).HasMaxLength(80);
        produtos.Property(p => p.Descricao).HasMaxLength(240);
        produtos.Property(p => p.Preco).HasPrecision(10, 2);
        produtos.HasData(
            new Produto { Id = 1, Nome = "Smash da Casa", Descricao = "Carne grelhada, cheddar e molho da casa no pão brioche.", Categoria = Categoria.Lanche, Preco = 24.90m },
            new Produto { Id = 2, Nome = "Frango Crocante", Descricao = "Filé empanado, alface fresca e maionese temperada.", Categoria = Categoria.Lanche, Preco = 22.00m },
            new Produto { Id = 3, Nome = "Sanduíche Caprese", Descricao = "Muçarela, tomate e manjericão no pão artesanal.", Categoria = Categoria.Lanche, Preco = 18.50m },
            new Produto { Id = 4, Nome = "Limonada da Casa", Descricao = "Limão espremido na hora. Copo de 400 ml.", Categoria = Categoria.Bebida, Preco = 8.50m },
            new Produto { Id = 5, Nome = "Guaraná", Descricao = "Refrigerante gelado. Lata de 350 ml.", Categoria = Categoria.Bebida, Preco = 6.00m },
            new Produto { Id = 6, Nome = "Chá de Pêssego", Descricao = "Chá gelado de pêssego. Copo de 400 ml.", Categoria = Categoria.Bebida, Preco = 9.00m });

        var clientes = model.Entity<Cliente>();
        clientes.Property(c => c.Nome).HasMaxLength(80);
        clientes.Property(c => c.Email).HasMaxLength(254);
        clientes.Property(c => c.EmailNormalizado).HasMaxLength(254).UseCollation("utf8mb4_bin");
        clientes.Property(c => c.SenhaHash).HasMaxLength(255);
        clientes.HasIndex(c => c.EmailNormalizado).IsUnique();

        var pedidos = model.Entity<Pedido>();
        pedidos.HasOne<Cliente>().WithMany().HasForeignKey(p => p.ClienteId).OnDelete(DeleteBehavior.SetNull);
        pedidos.HasIndex(p => new { p.ClienteId, p.Id });
        pedidos.Property(p => p.Total).HasPrecision(10, 2);
        pedidos.Property(p => p.Status).IsConcurrencyToken();
        pedidos.Property(p => p.CriadoEmUtc).HasConversion(
            v => v, v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
        pedidos.HasMany(p => p.Itens).WithOne().HasForeignKey(i => i.PedidoId).OnDelete(DeleteBehavior.Cascade);

        var itens = model.Entity<ItemPedido>();
        itens.Property(i => i.NomeProduto).HasMaxLength(80);
        itens.Property(i => i.PrecoUnitario).HasPrecision(10, 2);
        itens.HasOne<Produto>().WithMany().HasForeignKey(i => i.ProdutoId).OnDelete(DeleteBehavior.Restrict);
        itens.HasIndex(i => new { i.PedidoId, i.ProdutoId }).IsUnique();
    }
}
