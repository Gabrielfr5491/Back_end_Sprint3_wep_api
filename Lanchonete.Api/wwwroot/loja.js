"use strict";
const $ = id => document.getElementById(id);
const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const sprites = new Map([
  ["Smash da Casa", ["smash", 1]],
  ["Frango Crocante", ["frango", 2]],
  ["Sanduíche Caprese", ["caprese", 3]],
  ["Limonada da Casa", ["limonada", 4]],
  ["Guaraná", ["guarana", 5]],
  ["Chá de Pêssego", ["cha", 6]]
]);
let produtos = [], filtro = "Todos";
const feedback = new WeakMap();

function campo(tag, classe, texto) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto) e.textContent = texto;
  return e;
}
function icone(nome) {
  const e = campo("span", "sprite-icone ic-" + nome);
  e.setAttribute("aria-hidden", "true");
  return e;
}
function botao(texto, classe, clique) {
  const e = campo("button", classe, texto);
  e.type = "button";
  e.addEventListener("click", clique);
  return e;
}
function atualizarContagem(itens) {
  const quantidade = itens.reduce((total, item) => total + item.quantidade, 0);
  const badge = $("contagem-carrinho");
  badge.hidden = quantidade === 0;
  badge.textContent = quantidade > 99 ? "99+" : String(quantidade);
  $("atalho-carrinho").setAttribute("aria-label", "Carrinho, " + quantidade + (quantidade === 1 ? " item" : " itens"));
}
function mostrarErro(texto = "") {
  $("erro-carrinho").textContent = texto;
  $("erro-carrinho").hidden = !texto;
}
function sincronizarCarrinho() {
  try { atualizarContagem(window.BalcaoCarrinho.ler()); }
  catch { mostrarErro("Habilite o armazenamento do navegador para usar o carrinho."); }
}
async function carregar() {
  try {
    const r = await fetch("/api/produtos");
    if (!r.ok) throw new Error();
    const dados = await r.json();
    if (!Array.isArray(dados)) throw new Error();
    produtos = dados;
    renderizarProdutos();
  } catch {
    $("aviso-cardapio").replaceChildren(document.createTextNode("Não foi possível carregar o cardápio. "), botao("Tentar novamente", "botao-contorno", carregar));
  }
}
function adicionarAoCarrinho(produto, botaoAdicionar, rotulo) {
  try {
    const itens = window.BalcaoCarrinho.ler();
    const existente = itens.find(item => item.produtoId === produto.id);
    if (existente && existente.quantidade >= 99) return mostrarErro("O limite é de 99 unidades por produto.");
    if (!existente && itens.length >= 50) return mostrarErro("O limite é de 50 produtos diferentes.");
    if (existente) existente.quantidade++;
    else itens.push({ produtoId: produto.id, quantidade: 1 });
    window.BalcaoCarrinho.salvar(itens);
    atualizarContagem(itens);
    mostrarErro();
    $("status-cardapio").textContent = produto.nome + " no carrinho. Quantidade deste item: " + (existente?.quantidade ?? 1) + ".";
    clearTimeout(feedback.get(botaoAdicionar));
    rotulo.textContent = "Adicionado";
    feedback.set(botaoAdicionar, setTimeout(() => { rotulo.textContent = "Adicionar"; }, 1000));
  } catch {
    mostrarErro("Não foi possível salvar o carrinho neste navegador.");
  }
}
function renderizarProdutos() {
  $("produtos").replaceChildren();
  const visiveis = produtos.filter(p => filtro === "Todos" || p.categoria === filtro);
  $("aviso-cardapio").textContent = visiveis.length ? "" : "Nenhum produto disponível nesta categoria.";
  for (const p of visiveis) {
    const art = campo("article", "produto");
    const bebida = p.categoria === "Bebida";
    const [sprite, variante] = sprites.get(p.nome) || (bebida ? ["bebida", 4] : ["lanche", 1]);
    const visual = campo("div", "produto-art variante-" + variante + (bebida ? " bebida" : ""));
    visual.setAttribute("aria-hidden", "true");
    const arte = campo("img");
    arte.src = "arte/" + sprite + ".svg";
    arte.alt = "";
    arte.width = 88;
    arte.height = 88;
    arte.decoding = "async";
    visual.append(arte);
    const conteudo = campo("div", "produto-conteudo");
    const controles = campo("div", "produto-acoes");
    controles.append(campo("strong", "preco", brl.format(p.preco)));
    const rotulo = campo("span", "", "Adicionar");
    const adicionar = botao("", "botao-contorno", () => adicionarAoCarrinho(p, adicionar, rotulo));
    adicionar.setAttribute("aria-label", "Adicionar ao Carrinho: " + p.nome);
    adicionar.append(icone("porcao"), rotulo);
    controles.append(adicionar);
    const categoria = campo("span", "mini categoria");
    categoria.append(icone(bebida ? "copo-gelo" : "chapa"), document.createTextNode(p.categoria));
    conteudo.append(categoria, campo("h3", "", p.nome), campo("p", "", p.descricao), controles);
    art.append(visual, conteudo);
    $("produtos").append(art);
  }
}
function aplicarFiltro(valor) {
  if (!["Todos", "Lanche", "Bebida"].includes(valor)) return;
  filtro = valor;
  for (const botaoFiltro of $("filtros").querySelectorAll("button"))
    botaoFiltro.setAttribute("aria-pressed", String(botaoFiltro.dataset.filtro === valor));
  renderizarProdutos();
}
$("filtros").addEventListener("click", e => {
  const alvo = e.target.closest("button[data-filtro]");
  if (alvo) aplicarFiltro(alvo.dataset.filtro);
});
document.addEventListener("balcao:filtro", e => aplicarFiltro(e.detail));
window.addEventListener("storage", e => {
  if (e.key === window.BalcaoCarrinho.chave || e.key === null) sincronizarCarrinho();
});
window.addEventListener("pageshow", e => {
  if (e.persisted) { sincronizarCarrinho(); carregar(); }
});
sincronizarCarrinho();
carregar();
