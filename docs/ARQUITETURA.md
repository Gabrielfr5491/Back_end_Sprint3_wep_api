# Documento de arquitetura · Pixelrante

## 1. Proposta e aproveitamento do projeto-base

A estrutura do **AulaBackManha.zip** foi usada como referência: um projeto ASP.NET Core com Controllers, DTOs, Models, Services, Repositories, Data, Migrations e interface estática em `wwwroot`. O domínio Livros/Categorias foi substituído por Produtos/Pedidos. Foram mantidas a organização em camadas, a injeção de dependências em Program.cs, a publicação da View pela mesma aplicação, o provider Pomelo/MySQL e a autenticação JWT. O novo projeto não depende dos arquivos de build, dados ou segredos da base.

| Camada | Responsabilidade |
| --- | --- |
| View · HTML, Bootstrap, CSS e JavaScript | Carrega a vitrine e o carrossel, guarda apenas IDs/quantidades do carrinho no navegador e faz o envio em uma página própria. O perfil consulta o histórico do cliente; o painel consome GET, POST, PUT e DELETE. |
| Controllers | Expõem os recursos REST, validam o formato dos DTOs e aplicam autorização e códigos HTTP. Não calculam preços nem acessam o DbContext diretamente. |
| DTOs | Separam o JSON aceito do esquema persistido. DTO de checkout não aceita campos extras, inclusive preço ou total. |
| Services | Validam a disponibilidade, agregam IDs repetidos, calculam com decimal e controlam transições de status. |
| Repositories · interfaces e classes EF | Consultam e gravam entidades, com operações assíncronas. |
| Data · DbContext e Migrations | Define mapeamento, relacionamentos, precisão monetária e dados de demonstração. |

Fluxo: **View → Controller → Service → Repository → DbContext → MySQL**. A resposta devolve o total calculado e os detalhes persistidos.

## 2. Modelo relacional

- **Produtos:** Id (PK), Nome, Descricao, Categoria (Lanche ou Bebida), Preco, Ativo e Excluido.
- **Clientes:** Id (PK), Nome, Email, EmailNormalizado (único) e SenhaHash.
- **Pedidos:** Id (PK), ClienteId (FK opcional), CriadoEmUtc, Status e Total. Pedidos de visitantes e pedidos antigos permanecem com ClienteId nulo.
- **ItensPedido:** Id (PK), PedidoId (FK), ProdutoId (FK), NomeProduto, Quantidade e PrecoUnitario.
- Um Pedido contém muitos ItensPedido e um Produto pode ocorrer em vários pedidos. A combinação PedidoId/ProdutoId é única.
- As colunas monetárias usam `decimal(10,2)`. O pedido guarda preço e nome no momento da compra para preservar o histórico após mudanças no cardápio.
- DELETE de produto é exclusão lógica. DELETE de pedido significa cancelar, sem apagar seus dados. Pedidos concluídos e cancelados são estados finais.
- Pedido e itens são gravados juntos numa chamada a SaveChanges; se a gravação falhar, o banco não fica com um pedido parcial. O status é um token de concorrência para distinguir atualizações simultâneas.

## 3. Contratos HTTP

| Método e recurso | Acesso | Resultado |
| --- | --- | --- |
| POST /api/auth/login | Público, com credenciais administrativas | 200 + token JWT ou 401 |
| POST /api/clientes | Público | 201 com perfil e sessão; 400 ou 409 |
| POST /api/clientes/login | Público | 200 com perfil e sessão; 401 se credenciais inválidas |
| POST /api/clientes/sair | Cliente | 204, encerra a sessão |
| GET /api/clientes/perfil | Cliente | 200 com nome e e-mail ou 401 |
| GET /api/clientes/pedidos | Cliente | 200, somente pedidos do próprio perfil |
| GET /api/produtos | Público; Admin autenticado também vê inativos | 200 |
| GET /api/produtos/{id} | Público para ativos; Admin pode consultar inativos | 200 ou 404 |
| POST /api/produtos | Admin | 201 + Location, ou 400 |
| PUT /api/produtos/{id} | Admin | 200, 400 ou 404 |
| DELETE /api/produtos/{id} | Admin | 204 ou 404 |
| POST /api/pedidos | Público | 201 + comprovante + Location para o detalhe administrativo, ou 400 |
| GET /api/pedidos?pagina=1&limite=10 | Admin | 200, pedidos em ordem decrescente |
| GET /api/pedidos/{id} | Admin | 200 ou 404 |
| PUT /api/pedidos/{id} | Admin | 200, 400, 404 ou 409 |
| DELETE /api/pedidos/{id} | Admin | 204, 404 ou 409 |

Transições válidas: Recebido → EmPreparo → Concluido. É possível cancelar a partir de Recebido ou EmPreparo; repetir o cancelamento é idempotente. Um pedido exige de 1 a 50 linhas no DTO, com 1 a 99 unidades por produto após união de linhas iguais. O serviço recusa IDs indisponíveis e não grava pedidos inválidos. Problemas de validação e negócio usam ProblemDetails; 401/403 sinalizam falta de autenticação/perfil e 429 indica limitação de requisições.

## 4. Controle de acesso e escopo

A vitrine pode consultar produtos disponíveis e criar pedidos sem cadastro. A conta do cliente é separada da autenticação do administrador: a senha é armazenada com hash do PasswordHasher do ASP.NET e a sessão usa cookie HttpOnly com SameSite=Strict. O navegador não recebe a senha ou o hash em resposta. O servidor vincula o pedido ao cliente somente quando há uma sessão válida e mantém o DTO de checkout restrito a IDs e quantidades. Só o perfil Admin pode alterar o catálogo e acessar o histórico completo. O login gera JWT assinado, com validação de emissor, público, expiração, chave e algoritmo. A senha administrativa vem da configuração, não de um endpoint público de cadastro. Em desenvolvimento, se não houver chave JWT configurada, uma chave temporária aleatória é gerada a cada início. O painel mantém o token em memória e não o grava em localStorage.

O sistema não processa pagamentos. O checkout como visitante não coleta nome ou e-mail; esses dados são usados apenas quando o cliente escolhe criar perfil. A aplicação foi feita para uso acadêmico local; não deve ser exposta com a configuração de demonstração.

## 5. Referências

MICROSOFT. *ASP.NET Core documentation*. [S. l.]: Microsoft, [s. d.]. Disponível em: https://learn.microsoft.com/aspnet/core/. Acesso em: 3 dez. 2026.

MICROSOFT. *Migrations Overview*. [S. l.]: Microsoft, [s. d.]. Disponível em: https://learn.microsoft.com/ef/core/managing-schemas/migrations/. Acesso em: 3 dez. 2026.

BOOTSTRAP AUTHORS. *Bootstrap 5.3 documentation*. [S. l.], [s. d.]. Disponível em: https://getbootstrap.com/docs/5.3/getting-started/introduction/. Acesso em: 3 dez. 2026.
