using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;
using Lanchonete.Api.Models;

namespace Lanchonete.Api.DTOs;

public sealed record ProdutoEntrada(
    [Required, StringLength(80)] string Nome,
    [StringLength(240)] string? Descricao,
    [EnumDataType(typeof(Categoria))] Categoria Categoria,
    [Range(typeof(decimal), "0.01", "9999.99")] decimal Preco,
    bool Ativo = true);

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record PedidoEntrada([Required, MinLength(1), MaxLength(50)] List<ItemPedidoEntrada?> Itens);

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record ItemPedidoEntrada(
    [Range(1, int.MaxValue)] int ProdutoId,
    [Range(1, 99)] int Quantidade);

public sealed record AtualizarPedidoEntrada([EnumDataType(typeof(StatusPedido))] StatusPedido Status);
public sealed record LoginEntrada(
    [Required, StringLength(100)] string Usuario,
    [Required, StringLength(200)] string Senha);
public sealed record LoginSaida(string Token, DateTime ExpiraEmUtc);
public sealed record ProdutoSaida(int Id, string Nome, string Descricao, Categoria Categoria, decimal Preco, bool Ativo);
public sealed record ItemPedidoSaida(int ProdutoId, string NomeProduto, int Quantidade, decimal PrecoUnitario, decimal Subtotal);
public sealed record PedidoSaida(int Id, DateTime CriadoEmUtc, StatusPedido Status, decimal Total, IReadOnlyList<ItemPedidoSaida> Itens);
