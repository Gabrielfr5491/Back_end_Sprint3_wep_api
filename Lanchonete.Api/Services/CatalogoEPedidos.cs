using Lanchonete.Api.DTOs;
using Lanchonete.Api.Models;
using Lanchonete.Api.Repositories;

namespace Lanchonete.Api.Services;

public sealed class RegraException(int status, string mensagem) : Exception(mensagem)
{
    public int Status { get; } = status;
}

public sealed class ProdutoService(IProdutoRepository repo)
{
    private static ProdutoSaida Saida(Produto p) => new(p.Id, p.Nome, p.Descricao, p.Categoria, p.Preco, p.Ativo);

    public async Task<IReadOnlyList<ProdutoSaida>> Listar(bool admin, CancellationToken ct) =>
        (await repo.Listar(admin, ct)).Select(Saida).ToList();

    public async Task<ProdutoSaida> Buscar(int id, bool admin, CancellationToken ct)
    {
        var p = await repo.Buscar(id, false, ct);
        if (p is null || (!admin && !p.Ativo)) throw new RegraException(404, "Produto não encontrado.");
        return Saida(p);
    }

    public async Task<ProdutoSaida> Criar(ProdutoEntrada dto, CancellationToken ct)
    {
        var p = new Produto();
        Preencher(p, dto);
        await repo.Adicionar(p, ct);
        return Saida(p);
    }

    public async Task<ProdutoSaida> Atualizar(int id, ProdutoEntrada dto, CancellationToken ct)
    {
        var p = await Existente(id, ct);
        Preencher(p, dto);
        await repo.Salvar(ct);
        return Saida(p);
    }

    public async Task Remover(int id, CancellationToken ct)
    {
        var p = await Existente(id, ct);
        p.Excluido = true;
        p.Ativo = false;
        await repo.Salvar(ct);
    }

    private async Task<Produto> Existente(int id, CancellationToken ct) =>
        await repo.Buscar(id, true, ct) ?? throw new RegraException(404, "Produto não encontrado.");

    private static void Preencher(Produto p, ProdutoEntrada dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Nome)) throw new RegraException(400, "Informe o nome do produto.");
        if (dto.Preco != decimal.Round(dto.Preco, 2)) throw new RegraException(400, "Informe um preço com até duas casas decimais.");
        p.Nome = dto.Nome.Trim();
        p.Descricao = dto.Descricao?.Trim() ?? "";
        p.Categoria = dto.Categoria;
        p.Preco = dto.Preco;
        p.Ativo = dto.Ativo;
    }
}

public sealed class PedidoService(IPedidoRepository pedidos, IProdutoRepository produtos)
{
    public async Task<PedidoSaida> Criar(PedidoEntrada dto, int? clienteId, CancellationToken ct)
    {
        var quantidades = new Dictionary<int, int>();
        foreach (var item in dto.Itens)
        {
            if (item is null) throw new RegraException(400, "A lista contém um item inválido.");
            var quantidade = quantidades.GetValueOrDefault(item.ProdutoId) + item.Quantidade;
            if (quantidade > 99) throw new RegraException(400, "O limite é de 99 unidades por produto.");
            quantidades[item.ProdutoId] = quantidade;
        }

        var encontrados = (await produtos.BuscarDisponiveis(quantidades.Keys.ToArray(), ct)).ToDictionary(p => p.Id);
        var pedido = new Pedido { ClienteId = clienteId };
        foreach (var (id, quantidade) in quantidades)
        {
            if (!encontrados.TryGetValue(id, out var p))
                throw new RegraException(400, $"Produto {id} inexistente ou indisponível.");
            pedido.Itens.Add(new ItemPedido { ProdutoId = id, NomeProduto = p.Nome, Quantidade = quantidade, PrecoUnitario = p.Preco });
        }
        pedido.Total = pedido.Itens.Sum(i => i.PrecoUnitario * i.Quantidade);
        await pedidos.Adicionar(pedido, ct);
        return Saida(pedido);
    }

    public async Task<IReadOnlyList<PedidoSaida>> Listar(int pagina, int limite, CancellationToken ct) =>
        (await pedidos.Listar(pagina, limite, ct)).Select(Saida).ToList();

    public async Task<IReadOnlyList<PedidoSaida>> ListarDoCliente(int clienteId, int pagina, int limite, CancellationToken ct) =>
        (await pedidos.ListarDoCliente(clienteId, pagina, limite, ct)).Select(Saida).ToList();

    public async Task<PedidoSaida> Buscar(int id, CancellationToken ct) => Saida(await Existente(id, false, ct));

    public async Task<PedidoSaida> AlterarStatus(int id, StatusPedido novo, CancellationToken ct)
    {
        var p = await Existente(id, true, ct);
        if (p.Status == novo) return Saida(p);

        var permitido = (p.Status, novo) switch
        {
            (StatusPedido.Recebido, StatusPedido.EmPreparo or StatusPedido.Cancelado) => true,
            (StatusPedido.EmPreparo, StatusPedido.Concluido or StatusPedido.Cancelado) => true,
            _ => false
        };
        if (!permitido) throw new RegraException(409, "O pedido não pode mudar para esse status.");
        p.Status = novo;
        await pedidos.Salvar(ct);
        return Saida(p);
    }

    private async Task<Pedido> Existente(int id, bool rastrear, CancellationToken ct) =>
        await pedidos.Buscar(id, rastrear, ct) ?? throw new RegraException(404, "Pedido não encontrado.");

    private static PedidoSaida Saida(Pedido p) => new(p.Id, p.CriadoEmUtc, p.Status, p.Total,
        p.Itens.OrderBy(i => i.Id).Select(i => new ItemPedidoSaida(i.ProdutoId, i.NomeProduto, i.Quantidade,
            i.PrecoUnitario, i.Quantidade * i.PrecoUnitario)).ToList());
}
