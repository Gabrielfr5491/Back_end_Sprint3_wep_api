"use strict";

(() => {
  const $ = (id) => document.getElementById(id);
  const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  const data = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
  const status = { Recebido: "Recebido", EmPreparo: "Em preparo", Concluido: "Concluído", Cancelado: "Cancelado" };
  const tamanhoPagina = 12;
  let pagina = 1;
  let carregando = false;
  let autenticando = false;
  let contaAtiva = false;
  let versao = 0;
  const parametros = new URLSearchParams(location.search);
  $("voltar-checkout").hidden = parametros.get("voltar") !== "checkout";

  function texto(tag, valor, classe = "") {
    const el = document.createElement(tag);
    el.textContent = valor;
    if (classe) el.className = classe;
    return el;
  }

  function aviso(mensagem, estado = "") {
    $("aviso-perfil").textContent = mensagem;
    $("aviso-perfil").className = "perfil-aviso" + (estado ? " " + estado : "");
  }

  async function api(caminho, corpo, metodo = "GET") {
    const resposta = await fetch("/api/clientes" + caminho, {
      method: metodo, credentials: "same-origin",
      headers: corpo ? { "Content-Type": "application/json" } : {},
      ...(corpo ? { body: JSON.stringify(corpo) } : {})
    });
    if (!resposta.ok) {
      const erro = await resposta.json().catch(() => null);
      const validacoes = erro?.errors ? Object.values(erro.errors).flat() : [];
      const e = new Error(erro?.detail || (validacoes.length ? "Confira os campos do formulário e tente novamente." : "") ||
        (resposta.status === 429 ? "Muitas tentativas. Aguarde um minuto e tente novamente." : "") ||
        "Não foi possível concluir a solicitação.");
      e.status = resposta.status;
      throw e;
    }
    return resposta.status === 204 ? null : resposta.json();
  }

  function modo(criar, focar = true) {
    $("mostrar-entrar").setAttribute("aria-pressed", String(!criar));
    $("mostrar-criar").setAttribute("aria-pressed", String(criar));
    $("form-entrar").hidden = criar;
    $("form-criar").hidden = !criar;
    $("acesso-titulo").textContent = criar ? "Criar perfil" : "Entrar";
    aviso("");
    if (focar) $(criar ? "novo-nome" : "login-email").focus();
  }

  function mostrarAcesso(criar = false) {
    versao++;
    carregando = false;
    contaAtiva = false;
    pagina = 1;
    $("conta").hidden = true;
    $("conta-nome").textContent = "";
    $("conta-email").textContent = "";
    $("historico").replaceChildren();
    $("acesso").hidden = false;
    modo(criar, false);
  }

  async function mostrarConta(perfil, mensagem = "") {
    versao++;
    carregando = false;
    contaAtiva = true;
    $("acesso").hidden = true;
    $("conta").hidden = false;
    $("conta-nome").textContent = perfil.nome;
    $("conta-email").textContent = perfil.email;
    aviso(mensagem, "sucesso");
    await pedidos(1);
  }

  function criarPedido(pedido) {
    const li = texto("li", "", "historico-card");
    const cabecalho = texto("div", "", "historico-cabecalho");
    cabecalho.append(texto("strong", "Pedido #" + pedido.id), texto("strong", moeda.format(pedido.total), "historico-pedido-total"));
    const meta = texto("div", "", "historico-meta");
    meta.append(texto("span", status[pedido.status] || pedido.status, "selo"),
      texto("span", data.format(new Date(pedido.criadoEmUtc))));
    const itens = texto("ul", "", "historico-itens");
    for (const item of pedido.itens) itens.append(texto("li", item.quantidade + " × " + item.nomeProduto));
    li.append(cabecalho, meta, itens);
    return li;
  }

  async function pedidos(destino) {
    if (carregando || destino < 1 || !contaAtiva) return;
    carregando = true;
    const consulta = versao;
    $("aviso-pedidos").textContent = "Buscando seus pedidos…";
    try {
      const lista = await api("/pedidos?pagina=" + destino + "&limite=" + tamanhoPagina);
      if (!contaAtiva || versao !== consulta) return;
      if (!lista.length && destino > 1) {
        $("pedidos-proxima").disabled = true;
        $("aviso-pedidos").textContent = "Não há mais pedidos.";
        return;
      }
      pagina = destino;
      $("historico").replaceChildren(...lista.map(criarPedido));
      $("historico-controles").hidden = pagina === 1 && lista.length < tamanhoPagina;
      $("pedidos-anterior").disabled = pagina === 1;
      $("pedidos-proxima").disabled = lista.length < tamanhoPagina;
      $("pedidos-pagina").textContent = "Página " + pagina;
      $("aviso-pedidos").textContent = lista.length ? "" : "Ainda não há pedidos vinculados à sua conta.";
    } catch (e) {
      if (!contaAtiva || versao !== consulta) return;
      if (e.status === 401) {
        mostrarAcesso();
        aviso("Sua sessão expirou. Entre novamente.", "erro");
      } else {
        $("aviso-pedidos").textContent = "Não foi possível carregar seus pedidos agora.";
      }
    } finally {
      if (versao === consulta) carregando = false;
    }
  }

  async function enviar(evento, criar) {
    evento.preventDefault();
    if (autenticando) return;
    autenticando = true;
    const formulario = evento.currentTarget;
    const botao = formulario.querySelector("button[type=submit]");
    const dados = Object.fromEntries(new FormData(formulario));
    dados.email = dados.email.trim();
    if (criar) dados.nome = dados.nome.trim();
    botao.disabled = true;
    $("mostrar-entrar").disabled = $("mostrar-criar").disabled = true;
    aviso(criar ? "Criando perfil…" : "Entrando…");
    try {
      const conta = await api(criar ? "" : "/login", dados, "POST");
      formulario.reset();
      await mostrarConta(conta, criar ? "Perfil criado. Você já está na sua conta." : "Você entrou na sua conta.");
      if (!$("voltar-checkout").hidden && contaAtiva) $("voltar-checkout").focus();
    } catch (e) {
      aviso(e.message, "erro");
    } finally {
      autenticando = false;
      botao.disabled = false;
      $("mostrar-entrar").disabled = $("mostrar-criar").disabled = false;
    }
  }

  $("mostrar-entrar").addEventListener("click", () => modo(false));
  $("mostrar-criar").addEventListener("click", () => modo(true));
  $("form-entrar").addEventListener("submit", (e) => enviar(e, false));
  $("form-criar").addEventListener("submit", (e) => enviar(e, true));
  $("pedidos-anterior").addEventListener("click", () => pedidos(pagina - 1));
  $("pedidos-proxima").addEventListener("click", () => pedidos(pagina + 1));
  $("sair").addEventListener("click", async () => {
    $("sair").disabled = true;
    try { await api("/sair", undefined, "POST"); }
    catch (e) {
      if (e.status !== 401) { aviso(e.message, "erro"); return; }
    } finally {
      $("sair").disabled = false;
    }
    mostrarAcesso();
    aviso("Você saiu da sua conta.", "sucesso");
    $("login-email").focus();
  });

  (async () => {
    try {
      await mostrarConta(await api("/perfil"));
    } catch (e) {
      mostrarAcesso(parametros.get("modo") === "criar");
      if (e.status !== 401) aviso("Não foi possível consultar a sessão. Você pode tentar entrar.", "erro");
    }
  })();
})();
