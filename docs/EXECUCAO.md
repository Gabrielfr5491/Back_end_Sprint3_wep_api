# Executar o Pixelrante localmente

Pré-requisitos: SDK .NET 10, Docker com Compose, Bash e OpenSSL. Na raiz do projeto:

```bash
bash iniciar-local.sh
```

O script gera senhas aleatórias no arquivo privado `.env.local` ignorado pelo Git, inicia o MySQL local e sobe a aplicação. Abra http://localhost:5080; o painel está em http://localhost:5080/painel.html. Para consultar a senha local do painel no seu terminal, use `bash iniciar-local.sh --acesso`. Não compartilhe esse arquivo ou sua saída. Se já tiver um volume de testes existente, não o apague para realizar essa configuração; use a conexão desse banco manualmente.

Para iniciar com um MySQL já configurado, informe `ConnectionStrings__ConexaoPadrao` e `Admin__Senha` (mínimo de 12 caracteres) na configuração local antes de executar `dotnet run --project Lanchonete.Api`. Em produção, use também `Jwt__Key` (mínimo de 32 bytes) e HTTPS. Nenhum valor de credencial é incluído no repositório.

Na coleção Postman, defina `usuario` e `senha` como variáveis locais. O roteiro de navegador em `tests/navegador.py` lê `Admin__Senha` do ambiente de teste.
