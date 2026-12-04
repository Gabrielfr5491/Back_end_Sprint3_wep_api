using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace Lanchonete.Api.DTOs;

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record CriarClienteEntrada(
    [Required, StringLength(80, MinimumLength = 2)] string Nome,
    [Required, EmailAddress, StringLength(254)] string Email,
    [Required, StringLength(128, MinimumLength = 8)] string Senha);

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record LoginClienteEntrada(
    [Required, EmailAddress, StringLength(254)] string Email,
    [Required, StringLength(128)] string Senha);

public sealed record ClienteSaida(string Nome, string Email);
