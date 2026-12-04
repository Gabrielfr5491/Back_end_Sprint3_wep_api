namespace Lanchonete.Api.Models;

public sealed class Cliente
{
    public int Id { get; set; }
    public string Nome { get; set; } = "";
    public string Email { get; set; } = "";
    public string EmailNormalizado { get; set; } = "";
    public string SenhaHash { get; set; } = "";
}
