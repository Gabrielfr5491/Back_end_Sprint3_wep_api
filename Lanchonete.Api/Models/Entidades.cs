namespace Lanchonete.Api.Models;

public enum Categoria { Lanche = 1, Bebida = 2 }
public enum StatusPedido { Recebido = 1, EmPreparo = 2, Concluido = 3, Cancelado = 4 }

public sealed class Produto
{
    public int Id { get; set; }
    public string Nome { get; set; } = "";
    public string Descricao { get; set; } = "";
    public Categoria Categoria { get; set; }
    public decimal Preco { get; set; }
    public bool Ativo { get; set; } = true;
    public bool Excluido { get; set; }
}

public sealed class Pedido
{
    public int Id { get; set; }
    public DateTime CriadoEmUtc { get; set; } = DateTime.UtcNow;
    public StatusPedido Status { get; set; } = StatusPedido.Recebido;
    public decimal Total { get; set; }
    public int? ClienteId { get; set; }
    public List<ItemPedido> Itens { get; set; } = [];
}

public sealed class ItemPedido
{
    public int Id { get; set; }
    public int PedidoId { get; set; }
    public int ProdutoId { get; set; }
    public string NomeProduto { get; set; } = "";
    public int Quantidade { get; set; }
    public decimal PrecoUnitario { get; set; }
}
