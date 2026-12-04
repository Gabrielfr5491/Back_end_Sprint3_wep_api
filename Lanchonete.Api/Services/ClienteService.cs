using System.Net.Mail;
using System.Security.Claims;
using Lanchonete.Api.DTOs;
using Lanchonete.Api.Models;
using Lanchonete.Api.Repositories;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using MySqlConnector;

namespace Lanchonete.Api.Services;

public static class ClienteSessao
{
    public const string Esquema = "ClienteCookie";
    public const string Perfil = "Cliente";

    public static int? Id(ClaimsPrincipal? principal) =>
        principal?.Identity?.IsAuthenticated == true && principal.IsInRole(Perfil) &&
        int.TryParse(principal.FindFirstValue(ClaimTypes.NameIdentifier), out var id) && id > 0 ? id : null;

    public static ClaimsPrincipal Principal(Cliente cliente) => new(new ClaimsIdentity(
        [new Claim(ClaimTypes.NameIdentifier, cliente.Id.ToString()), new Claim(ClaimTypes.Role, Perfil)], Esquema));
}

public sealed class ClienteService(IClienteRepository repo, IPasswordHasher<Cliente> senhas)
{
    private static readonly Cliente ContaSimulada = new();
    private static readonly string HashSimulado = new PasswordHasher<Cliente>().HashPassword(ContaSimulada, "verificacao-interna-sem-conta");

    public async Task<Cliente> Criar(CriarClienteEntrada dto, CancellationToken ct)
    {
        var nome = dto.Nome.Trim();
        if (nome.Length < 2 || nome.Any(char.IsControl))
            throw new RegraException(400, "Informe um nome válido.");
        if (string.IsNullOrWhiteSpace(dto.Senha))
            throw new RegraException(400, "Informe uma senha de pelo menos 8 caracteres.");
        var email = dto.Email.Trim();
        if (!MailAddress.TryCreate(email, out var endereco) || endereco.Address != email)
            throw new RegraException(400, "Informe um endereço de e-mail válido.");
        var normalizado = NormalizarEmail(email);
        var cliente = new Cliente { Nome = nome, Email = email, EmailNormalizado = normalizado };
        cliente.SenhaHash = senhas.HashPassword(cliente, dto.Senha);
        try { await repo.Adicionar(cliente, ct); }
        catch (DbUpdateException ex) when (ex.InnerException is MySqlException { Number: 1062 })
        {
            throw new RegraException(409, "Não foi possível cadastrar este e-mail. Se já tem uma conta, entre com sua senha.");
        }
        return cliente;
    }

    public async Task<Cliente> Entrar(LoginClienteEntrada dto, CancellationToken ct)
    {
        var cliente = await repo.BuscarEmail(NormalizarEmail(dto.Email), ct);
        var resultado = senhas.VerifyHashedPassword(cliente ?? ContaSimulada, cliente?.SenhaHash ?? HashSimulado, dto.Senha);
        if (cliente is null || resultado == PasswordVerificationResult.Failed)
            throw new RegraException(401, "E-mail ou senha inválidos.");
        return cliente;
    }

    public Task<Cliente?> Buscar(int id, CancellationToken ct) => repo.Buscar(id, ct);
    public static ClienteSaida Saida(Cliente c) => new(c.Nome, c.Email);
    private static string NormalizarEmail(string email) => email.Trim().ToLowerInvariant();
}
