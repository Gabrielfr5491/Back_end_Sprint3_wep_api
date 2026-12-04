using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Lanchonete.Api.Data;

public static class ConfiguracaoBanco
{
    public static void Configurar(DbContextOptionsBuilder options, string conexao) =>
        options.UseMySql(conexao, new MySqlServerVersion(new Version(8, 4, 0)));
}

public sealed class AppDbContextFactory : IDesignTimeDbContextFactory<AppDbContext>
{
    public AppDbContext CreateDbContext(string[] args)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>();
        ConfiguracaoBanco.Configurar(options, Environment.GetEnvironmentVariable("ConnectionStrings__ConexaoPadrao")
            ?? "Server=127.0.0.1;Port=3306;Database=lanchonete;User=lanchonete;");
        return new AppDbContext(options.Options);
    }
}
