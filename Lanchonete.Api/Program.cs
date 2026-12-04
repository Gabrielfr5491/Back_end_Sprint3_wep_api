using System.Security.Cryptography;
using System.Text;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Lanchonete.Api.Data;
using Lanchonete.Api.Models;
using Microsoft.AspNetCore.Identity;
using Lanchonete.Api.Repositories;
using Lanchonete.Api.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using Swashbuckle.AspNetCore.SwaggerGen;

var builder = WebApplication.CreateBuilder(args);
var cfg = builder.Configuration;
var dev = builder.Environment.IsDevelopment();

builder.Services.AddControllers().AddJsonOptions(o =>
    o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter(allowIntegerValues: false)));
builder.Services.AddProblemDetails();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(o =>
{
    o.SwaggerDoc("v1", new OpenApiInfo { Title = "Pixelrante | API Lanchonete", Version = "v1",
        Description = "Cadastro de produtos, checkout e histórico de pedidos. As operações de gestão exigem JWT do perfil Admin." });
    o.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Type = SecuritySchemeType.Http, Scheme = "bearer", BearerFormat = "JWT",
        Description = "Cole o token retornado por POST /api/auth/login, sem o prefixo Bearer."
    });
    o.OperationFilter<JwtOperationFilter>();
});

var conexao = cfg.GetConnectionString("ConexaoPadrao") ??
    throw new InvalidOperationException("Configure ConnectionStrings__ConexaoPadrao.");
builder.Services.AddDbContext<AppDbContext>(o => ConfiguracaoBanco.Configurar(o, conexao));
builder.Services.AddScoped<IProdutoRepository, ProdutoRepository>();
builder.Services.AddScoped<IPedidoRepository, PedidoRepository>();
builder.Services.AddScoped<ProdutoService>();
builder.Services.AddScoped<PedidoService>();
builder.Services.AddScoped<AuthService>();
builder.Services.AddScoped<IClienteRepository, ClienteRepository>();
builder.Services.AddScoped<ClienteService>();
builder.Services.AddScoped<IPasswordHasher<Cliente>, PasswordHasher<Cliente>>();

var chave = cfg["Jwt:Key"];
var senha = cfg["Admin:Senha"];
if (string.IsNullOrWhiteSpace(senha) || senha.Length < 12)
    throw new InvalidOperationException("Configure Admin__Senha com pelo menos 12 caracteres.");
if (!dev && string.IsNullOrWhiteSpace(chave))
    throw new InvalidOperationException("Configure Jwt__Key para produção.");
var chaveBytes = string.IsNullOrWhiteSpace(chave) ? RandomNumberGenerator.GetBytes(32) : Encoding.UTF8.GetBytes(chave);
if (chaveBytes.Length < 32) throw new InvalidOperationException("Jwt__Key precisa de pelo menos 32 bytes.");
var auth = new AuthSettings(cfg["Admin:Usuario"] ?? "admin", senha, "Balcao03", "Balcao03",
    new SymmetricSecurityKey(chaveBytes));
builder.Services.AddSingleton(auth);
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o =>
{
    o.MapInboundClaims = false;
    o.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuerSigningKey = true, IssuerSigningKey = auth.Key,
        ValidateIssuer = true, ValidIssuer = auth.Issuer,
        ValidateAudience = true, ValidAudience = auth.Audience,
        ValidateLifetime = true, ClockSkew = TimeSpan.FromSeconds(15), RoleClaimType = "role",
        ValidAlgorithms = [SecurityAlgorithms.HmacSha256]
    };
}).AddCookie(ClienteSessao.Esquema, o =>
{
    o.Cookie.Name = "balcao03.cliente";
    o.Cookie.HttpOnly = true;
    o.Cookie.SameSite = SameSiteMode.Strict;
    o.Cookie.SecurePolicy = dev ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always;
    o.ExpireTimeSpan = TimeSpan.FromHours(12);
    o.SlidingExpiration = false;
    o.Events.OnRedirectToLogin = ctx => { ctx.Response.StatusCode = StatusCodes.Status401Unauthorized; return Task.CompletedTask; };
    o.Events.OnRedirectToAccessDenied = ctx => { ctx.Response.StatusCode = StatusCodes.Status403Forbidden; return Task.CompletedTask; };
});
builder.Services.AddAuthorization();
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = 429;
    o.AddPolicy("login", ctx => Janela(ctx, 12));
    o.AddPolicy("pedidos", ctx => Janela(ctx, 30));
    o.AddPolicy("cadastro-cliente", ctx => Janela(ctx, 6));
    o.AddPolicy("login-cliente", ctx => Janela(ctx, 10));
});

var app = builder.Build();
if (cfg.GetValue("AplicarMigrations", dev))
{
    await using var scope = app.Services.CreateAsyncScope();
    await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.MigrateAsync();
}

app.UseExceptionHandler(handler => handler.Run(async ctx =>
{
    var error = ctx.Features.Get<IExceptionHandlerFeature>()?.Error;
    var (status, detail) = error switch
    {
        RegraException regra => (regra.Status, regra.Message),
        DbUpdateConcurrencyException => (409, "O pedido foi atualizado por outra operação. Atualize o painel."),
        _ => (500, "O servidor não conseguiu concluir a operação.")
    };
    await Results.Problem(statusCode: status, detail: detail).ExecuteAsync(ctx);
}));
app.UseStatusCodePages();
if (dev)
{
    app.UseSwagger();
    app.UseSwaggerUI();
}
else
{
    app.UseHsts();
    app.UseHttpsRedirection();
}
app.Use(async (ctx, next) =>
{
    ctx.Response.Headers.XContentTypeOptions = "nosniff";
    ctx.Response.Headers.XFrameOptions = "DENY";
    if (ctx.Request.Path.StartsWithSegments("/api"))
        ctx.Response.Headers.CacheControl = "no-store";
    await next();
});
app.UseDefaultFiles();
app.UseStaticFiles(new StaticFileOptions
{
    OnPrepareResponse = ctx =>
    {
        // Depois de uma atualização, não misturar HTML, scripts e marca de versões diferentes.
        var extensao = Path.GetExtension(ctx.File.Name).ToLowerInvariant();
        if (extensao is ".html" or ".js" or ".css" or ".svg")
            ctx.Context.Response.Headers.CacheControl = "no-cache";
    }
});
app.UseRouting();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.Run();

static RateLimitPartition<string> Janela(HttpContext ctx, int limite) =>
    RateLimitPartition.GetFixedWindowLimiter(ctx.Connection.RemoteIpAddress?.ToString() ?? "local",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = limite, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 });

internal sealed class JwtOperationFilter : IOperationFilter
{
    public void Apply(OpenApiOperation op, OperationFilterContext ctx)
    {
        var protecao = ctx.MethodInfo.GetCustomAttributes(true).OfType<AuthorizeAttribute>().FirstOrDefault();
        if (protecao is null) return;
        if (protecao.AuthenticationSchemes == ClienteSessao.Esquema)
        {
            op.Responses.TryAdd("401", new OpenApiResponse { Description = "Entre na conta de cliente para continuar." });
            return;
        }
        op.Security = [new OpenApiSecurityRequirement
        {
            [new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" }
            }] = Array.Empty<string>()
        }];
        op.Responses.TryAdd("401", new OpenApiResponse { Description = "Autenticação necessária." });
        op.Responses.TryAdd("403", new OpenApiResponse { Description = "Perfil não autorizado." });
    }
}
