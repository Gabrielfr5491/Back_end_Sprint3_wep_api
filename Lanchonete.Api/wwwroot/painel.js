"use strict";
const $ = id => document.getElementById(id);
const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const dataHora = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
const rotulos = { Recebido: "Recebido", EmPreparo: "Em preparo", Concluido: "Concluído", Cancelado: "Cancelado" };
let token = "", idEdicao = null, pagina = 1, sessao = 0;

function aviso(msg, erro = false) {
  $("aviso").className = erro ? "erro" : "sucesso";
  $("aviso").textContent = msg;
}
function sair() {
  token = "";
  sessao++;
  pagina = 1;
  $("produtos").replaceChildren();
  $("pedidos").replaceChildren();
  limpar();
  $("gestao").hidden = true;
  $("login").hidden = false;
  $("usuario").focus();
}
async function api(path, method = "GET", body, autorizado = true) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (autorizado && token) headers.Authorization = "Bearer " + token;
  const res = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const dado = res.status === 204 ? null : await res.json().catch(() => ({}));
  if (!res.ok) {
    if (autorizado && res.status === 401) {
      sair();
      throw new Error("Sessão expirada. Entre novamente.");
    }
    throw new Error(dado?.detail || (res.status === 429 ? "Muitas tentativas. Aguarde um minuto." : dado?.title) || "Falha ao comunicar com a API.");
  }
  return dado;
}
function criar(tag, texto, classe) {
  const el = document.createElement(tag);
  if (texto !== undefined) el.textContent = texto;
  if (classe) el.className = classe;
  return el;
}
function botao(texto, fn) {
  const b = criar("button", texto, "btn btn-sm btn-outline-dark");
  b.type = "button";
  const sprites = { Editar: "editar", Excluir: "excluir", Cancelar: "excluir", Concluir: "check", "Iniciar preparo": "bandeja" };
  if (sprites[texto]) {
    const icon = criar("span", undefined, "sprite-icone ic-" + sprites[texto]);
    icon.setAttribute("aria-hidden", "true");
    b.prepend(icon);
    if (sprites[texto] === "excluir") b.classList.add("botao-perigo");
  }
  b.onclick = () => executar(fn, b);
  return b;
}
function linha(tbody, valores, acoes) {
  const tr = criar("tr");
  for (const valor of valores) tr.append(criar("td", valor));
  if (acoes) {
    const td = criar("td");
    const div = criar("div", undefined, "acoes");
    div.append(...acoes);
    td.append(div);
    tr.append(td);
  }
  $(tbody).append(tr);
}
function vazia(tbody, cols, mensagem) {
  const tr = criar("tr"), td = criar("td", mensagem, "text-secondary");
  td.colSpan = cols;
  tr.append(td);
  $(tbody).append(tr);
}
async function executar(fn, b) {
  if (b) b.disabled = true;
  try { await fn(); }
  catch (e) { aviso(e.message, true); }
  finally { if (b) b.disabled = false; }
}
async function carregarProdutos() {
  const versao = sessao;
  const produtos = await api("/api/produtos");
  if (versao !== sessao) return;
  $("produtos").replaceChildren();
  if (!produtos.length) vazia("produtos", 5, "Nenhum produto cadastrado.");
  for (const p of produtos) {
    linha("produtos", [p.nome, p.categoria, moeda.format(p.preco), p.ativo ? "Sim" : "Não"], [
      botao("Editar", () => editar(p)),
      botao("Excluir", async () => {
        if (!confirm("Remover " + p.nome + " do cardápio?")) return;
        await api("/api/produtos/" + p.id, "DELETE");
        if (idEdicao === p.id) limpar();
        await carregarProdutos();
        aviso("Produto removido do cardápio.");
      })
    ]);
  }
}
function editar(p) {
  idEdicao = p.id;
  $("nome").value = p.nome;
  $("descricao").value = p.descricao;
  $("categoria").value = p.categoria;
  $("preco").value = p.preco;
  $("ativo").checked = p.ativo;
  $("salvar-produto").textContent = "Salvar alterações";
  $("nome").focus();
}
function limpar() {
  idEdicao = null;
  $("form-produto").reset();
  $("salvar-produto").textContent = "Cadastrar produto";
}
async function carregarPedidos(destino = 1) {
  const versao = sessao;
  const pedidos = await api("/api/pedidos?pagina=" + destino + "&limite=11");
  // O endpoint pagina em blocos fixos de 11; mostramos até 11 por página.
  if (versao !== sessao) return;
  if (!pedidos.length && destino > 1) {
    $("proxima").disabled = true;
    aviso("Não há pedidos em outra página.");
    return;
  }
  pagina = destino;
  $("pagina").textContent = "Página " + pagina;
  $("anterior").disabled = pagina <= 1;
  $("proxima").disabled = pedidos.length < 11;
  $("pedidos").replaceChildren();
  if (!pedidos.length) vazia("pedidos", 6, "Nenhum pedido realizado.");
  for (const p of pedidos) {
    const acoes = [];
    const proximo = p.status === "Recebido" ? "EmPreparo" : p.status === "EmPreparo" ? "Concluido" : null;
    if (proximo) {
      acoes.push(botao(proximo === "EmPreparo" ? "Iniciar preparo" : "Concluir", async () => {
        await api("/api/pedidos/" + p.id, "PUT", { status: proximo });
        await carregarPedidos(pagina);
        aviso("Pedido #" + p.id + " atualizado.");
      }));
      acoes.push(botao("Cancelar", async () => {
        if (!confirm("Cancelar o pedido #" + p.id + "?")) return;
        await api("/api/pedidos/" + p.id, "DELETE");
        await carregarPedidos(pagina);
        aviso("Pedido #" + p.id + " cancelado. O registro foi mantido no histórico.");
      }));
    }
    linha("pedidos", ["#" + p.id, dataHora.format(new Date(p.criadoEmUtc)),
      p.itens.map(i => i.quantidade + "× " + i.nomeProduto).join(", "), moeda.format(p.total), rotulos[p.status] || p.status], acoes);
  }
}
$("form-login").onsubmit = e => {
  e.preventDefault();
  executar(async () => {
    const login = await api("/api/auth/login", "POST", { usuario: $("usuario").value, senha: $("senha").value }, false);
    token = login.token;
    sessao++;
    $("form-login").reset();
    $("login").hidden = true;
    $("gestao").hidden = false;
    aviso("");
    await Promise.all([carregarProdutos(), carregarPedidos()]);
  }, e.submitter);
};
$("form-produto").onsubmit = e => {
  e.preventDefault();
  executar(async () => {
    const alterando = idEdicao !== null;
    await api("/api/produtos" + (alterando ? "/" + idEdicao : ""), alterando ? "PUT" : "POST", {
      nome: $("nome").value.trim(), categoria: $("categoria").value, preco: Number($("preco").value),
      descricao: $("descricao").value.trim(), ativo: $("ativo").checked
    });
    limpar();
    await carregarProdutos();
    aviso(alterando ? "Produto atualizado." : "Produto cadastrado.");
  }, e.submitter);
};
$("sair").onclick = () => { sair(); aviso("Você saiu do painel."); };
$("novo").onclick = () => { limpar(); $("nome").focus(); };
$("atualizar-pedidos").onclick = () => executar(() => carregarPedidos(), $("atualizar-pedidos"));
$("anterior").onclick = () => executar(() => carregarPedidos(pagina - 1));
$("proxima").onclick = () => executar(() => carregarPedidos(pagina + 1));
