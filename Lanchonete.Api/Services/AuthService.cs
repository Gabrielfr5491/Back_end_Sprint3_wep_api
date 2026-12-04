using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Lanchonete.Api.DTOs;
using Microsoft.IdentityModel.Tokens;

namespace Lanchonete.Api.Services;

public sealed record AuthSettings(string Usuario, string Senha, string Issuer, string Audience, SymmetricSecurityKey Key);

public sealed class AuthService(AuthSettings settings)
{
    public LoginSaida? Entrar(LoginEntrada dto)
    {
        if (!Igual(dto.Usuario, settings.Usuario) | !Igual(dto.Senha, settings.Senha)) return null;

        var agora = DateTime.UtcNow;
        var expira = agora.AddHours(1);
        var token = new JwtSecurityToken(
            issuer: settings.Issuer, audience: settings.Audience,
            claims: [
                new Claim(JwtRegisteredClaimNames.Sub, settings.Usuario),
                new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
                new Claim("role", "Admin")
            ],
            notBefore: agora, expires: expira,
            signingCredentials: new SigningCredentials(settings.Key, SecurityAlgorithms.HmacSha256));
        return new LoginSaida(new JwtSecurityTokenHandler().WriteToken(token), expira);
    }

    private static bool Igual(string fornecido, string esperado) => CryptographicOperations.FixedTimeEquals(
        SHA256.HashData(Encoding.UTF8.GetBytes(fornecido)), SHA256.HashData(Encoding.UTF8.GetBytes(esperado)));
}
