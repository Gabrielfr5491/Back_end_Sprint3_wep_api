#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
umask 077
arquivo=.env.local
if [ ! -f "$arquivo" ]; then
  temp=$(mktemp .env.local.XXXXXX)
  trap 'rm -f "$temp"' EXIT
  {
    printf 'PIXELRANTE_DB_PASSWORD=%s\n' "$(openssl rand -hex 24)"
    printf 'PIXELRANTE_DB_ROOT_PASSWORD=%s\n' "$(openssl rand -hex 32)"
    printf 'PIXELRANTE_ADMIN_PASSWORD=%s\n' "$(openssl rand -hex 20)"
  } > "$temp"
  ln "$temp" "$arquivo" 2>/dev/null || test -f "$arquivo"
fi
ler() {
  local v
  v=$(sed -n "s/^$1=//p" "$arquivo")
  [[ "$v" =~ ^[a-fA-F0-9]{32,}$ ]] || { printf 'Variável ausente ou inválida no arquivo local: %s\n' "$1" >&2; return 1; }
  printf '%s' "$v"
}
PIXELRANTE_DB_PASSWORD="$(ler PIXELRANTE_DB_PASSWORD)"
PIXELRANTE_DB_ROOT_PASSWORD="$(ler PIXELRANTE_DB_ROOT_PASSWORD)"
Admin__Usuario=admin
Admin__Senha="$(ler PIXELRANTE_ADMIN_PASSWORD)"
export PIXELRANTE_DB_PASSWORD PIXELRANTE_DB_ROOT_PASSWORD Admin__Usuario Admin__Senha
export ConnectionStrings__ConexaoPadrao="Server=127.0.0.1;Port=3306;Database=lanchonete;User=lanchonete;Password=$PIXELRANTE_DB_PASSWORD;"
if [ "${1:-}" = "--acesso" ]; then
  printf 'Usuário do painel: %s\nSenha local do painel: %s\n' "$Admin__Usuario" "$Admin__Senha"
  exit 0
fi
docker compose --env-file "$arquivo" up -d --wait db
dotnet run --project Lanchonete.Api
