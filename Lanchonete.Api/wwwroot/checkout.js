"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  const armazenamento = window.BalcaoCarrinho;
  let itens = [];
  let produtos;
  let erroCatalogo = false;
  let solicitandoEnvio = false;
  let carregando = false;
  let enviando = false;
  let confirmado = false;
  let envioIncerto = false;
  let erroLocal = "";

  function elemento(tag, classe, texto) {
    const el = document.createElement(tag);
    if (classe) el.className = classe;
    if (texto) el.textContent = texto;
    return el;
  }
  function icone(nome) {
    const el = elemento("span", "sprite-icone ic-" + nome);
    el.setAttribute("aria-hidden", "true");
    return el;
  }
  function avisar(texto, erro = false) {
    const status = $("checkout-status");
    status.textContent = texto;
    status.classList.toggle("erro", erro);
  }
  function ler() {
    if (!armazenamento) throw new Error("Carrinho indisponível.");
    return armazenamento.ler();
  }
  const centavos = produto => Math.round(Number(produto.preco) * 100);
  const chave = linhas => [...linhas].sort((a,b) => a.produtoId - b.produtoId)
    .map(({ produtoId, quantidade }) => produtoId + ":" + quantidade).join(";");
  const subtotal = (linhas, catalogo) => linhas.reduce((total, item) => {
    const produto = catalogo?.get(item.produtoId);
    return total + (produto ? centavos(produto) * item.quantidade : 0);
  }, 0);
  async function consultarProdutos() {
    const resposta = await fetch("/api/produtos", { cache: "no-store" });
    if (!resposta.ok) throw new Error("Catálogo indisponível.");
    const dados = await resposta.json();
    if (!Array.isArray(dados) || dados.some(p => !p || !Number.isInteger(p.id) ||
        typeof p.nome !== "string" || !Number.isFinite(p.preco) || p.preco < 0))
      throw new Error("Resposta do catálogo inválida.");
    return new Map(dados.filter(produto => produto.ativo !== false).map(produto => [produto.id, produto]));
  }
  async function atualizarCatalogo() {
    try {
      produtos = await consultarProdutos();
      erroCatalogo = false;
    } catch (erro) {
      erroCatalogo = true;
      throw erro;
    }
  }
  function botaoItem(icon, rotulo, controle, evento) {
    const b = elemento("button", "botao-contorno");
    b.type = "button";
    b.dataset.controle = controle;
    b.setAttribute("aria-label", rotulo);
    b.append(icone(icon));
    b.disabled = enviando || carregando || Boolean(erroLocal);
    b.addEventListener("click", evento);
    return b;
  }
  function editar(produtoId, delta, controle) {
    if (enviando || confirmado || erroLocal || carregando) return;
    try {
      const atuais = ler();
      const item = atuais.find(x => x.produtoId === produtoId);
      if (!item) {
        itens = atuais;
        renderizar();
        avisar("Sua comanda mudou em outra aba. Confira a lista atualizada.");
        $("checkout-itens-titulo").focus();
        return;
      }
      const nome = produtos?.get(produtoId)?.nome || "Item #" + produtoId;
      const quantidade = delta === null ? 0 : item.quantidade + delta;
      if (quantidade > 99) return;
      const novas = atuais.flatMap(linha => linha.produtoId !== produtoId ? [linha] :
        quantidade > 0 ? [{ produtoId, quantidade }] : []);
      armazenamento.salvar(novas);
      itens = novas;
      renderizar();
      avisar(quantidade ? nome + ": " + quantidade + (quantidade === 1 ? " unidade." : " unidades.") : nome + " removido da comanda.");
      const foco = [...$("checkout-itens").querySelectorAll("button")].find(b => b.dataset.controle === controle && !b.disabled);
      const alternativo = $("checkout-itens").querySelector('button[data-controle="' + produtoId + '-"]:enabled');
      (foco || alternativo || $("checkout-itens-titulo")).focus({ preventScroll: true });
    } catch {
      avisar("Não foi possível salvar a comanda neste navegador. Seus itens não foram enviados.", true);
    }
  }
  function renderizarItem(item) {
    const produto = produtos?.get(item.produtoId);
    const nome = produto?.nome || "Item #" + item.produtoId;
    const li = elemento("li", "checkout-item");
    const texto = elemento("div");
    const acoes = elemento("div", "checkout-item-acoes");
    const indisponivel = erroCatalogo ? "Disponibilidade não verificada." : "Este item saiu do cardápio.";
    texto.append(elemento("strong", "checkout-item-nome", nome),
      elemento("span", "checkout-item-detalhe" + (produto ? "" : " checkout-item-indisponivel"),
        produto ? moeda.format(produto.preco) + " cada" : indisponivel));
    if (produto) {
      const menos = item.produtoId + "-";
      const mais = item.produtoId + "+";
      const aumentar = botaoItem("mais", "Aumentar quantidade de " + nome, mais, () => editar(item.produtoId, 1, mais));
      aumentar.disabled ||= item.quantidade >= 99;
      const numero = elemento("span", null, String(item.quantidade));
      numero.setAttribute("aria-label", "Quantidade: " + item.quantidade);
      acoes.append(botaoItem("menos", "Diminuir quantidade de " + nome, menos, () => editar(item.produtoId, -1, menos)),
        numero, aumentar);
      texto.append(elemento("span", "checkout-item-detalhe", "Total do item: " + moeda.format(centavos(produto) * item.quantidade / 100)));
    } else {
      const remover = botaoItem("excluir", "Remover " + nome, item.produtoId + "x", () => editar(item.produtoId, null, item.produtoId + "x"));
      remover.append(document.createTextNode("Remover"));
      acoes.append(remover);
    }
    li.append(texto, acoes);
    return li;
  }
  function renderizar() {
    const qtd = itens.reduce((total, item) => total + item.quantidade, 0);
    $("checkout-quantidade").textContent = qtd + (qtd === 1 ? " item" : " itens");
    const faltou = produtos && itens.some(x => !produtos.has(x.produtoId));
    $("checkout-total").textContent = qtd && (!produtos || faltou || erroCatalogo)
      ? "—" : moeda.format(subtotal(itens, produtos) / 100);
    const lista = $("checkout-itens");
    const status = $("checkout-lista-status");
    const mensagem = $("checkout-lista-mensagem");
    const tentar = $("checkout-tentar");
    const focoLinha = lista.contains(document.activeElement) ? document.activeElement.dataset.controle : null;
    lista.replaceChildren();
    if (produtos) lista.append(...itens.map(renderizarItem));
    if (focoLinha) {
      const alvo = [...lista.querySelectorAll("button:enabled")].find(b => b.dataset.controle === focoLinha);
      (alvo || $("checkout-itens-titulo")).focus({ preventScroll: true });
    }
    tentar.hidden = true;
    if (erroLocal) {
      status.hidden = false;
      mensagem.textContent = erroLocal;
      tentar.hidden = false;
    } else if (!itens.length) {
      status.hidden = false;
      mensagem.textContent = "Sua comanda está vazia. Escolha os itens no cardápio.";
    } else if (carregando && !produtos) {
      status.hidden = false;
      mensagem.textContent = "Carregando os itens da sua comanda…";
    } else if (!produtos || erroCatalogo) {
      status.hidden = false;
      mensagem.textContent = "Não foi possível consultar os preços. Seus itens continuam na comanda.";
      tentar.hidden = false;
    } else if (faltou) {
      status.hidden = false;
      mensagem.textContent = "Remova os itens indisponíveis antes de confirmar.";
    } else {
      status.hidden = true;
      mensagem.textContent = "";
    }
    const confirmar = $("confirmar-pedido");
    confirmar.disabled = enviando || carregando || confirmado || envioIncerto || !!erroLocal || erroCatalogo || !produtos || !itens.length || faltou;
    confirmar.setAttribute("aria-busy", String(enviando));
    confirmar.replaceChildren(document.createTextNode(enviando ? "Enviando ao balcão…" : "Confirmar pedido"), icone("seta"));
  }
  function sincronizarItens() {
    try {
      itens = ler();
      erroLocal = "";
    } catch {
      erroLocal = "O navegador não permitiu abrir sua comanda. Verifique se o armazenamento do site está habilitado.";
    }
  }
  async function carregar() {
    if (carregando || enviando || confirmado) return;
    sincronizarItens();
    if (erroLocal || !itens.length) {
      renderizar();
      return;
    }
    carregando = true;
    renderizar();
    try {
      await atualizarCatalogo();
    } catch {
      // Mantém a última lista conhecida, mas bloqueia o envio sem preços atualizados.
    } finally {
      carregando = false;
      sincronizarItens();
      renderizar();
    }
  }
  async function consultarPerfil() {
    const exibir = (titulo, mensagem, link) => {
      $("checkout-conta-titulo").textContent = titulo;
      $("checkout-conta-mensagem").textContent = mensagem;
      $("checkout-conta-link").textContent = link;
    };
    try {
      const r = await fetch("/api/clientes/perfil", { cache: "no-store" });
      if (r.status === 401 || r.status === 403) {
        exibir("Visitante", "Você pode finalizar sem criar conta.", "Entrar ou criar perfil");
        return;
      }
      if (!r.ok) throw new Error();
      const perfil = await r.json();
      if (typeof perfil.nome !== "string" || !perfil.nome.trim()) throw new Error();
      exibir(perfil.nome, "Pedidos feitos nesta conta aparecem no seu perfil.", "Ver meu perfil");
    } catch {
      exibir("Perfil indisponível", "Não foi possível consultar sua conta agora. Você ainda pode finalizar.", "Abrir minha conta");
    }
  }
  function mostrarRecibo(pedido, totalAnterior, aviso) {
    confirmado = true;
    $("checkout-revisao").hidden = true;
    $("checkout-recibo").hidden = false;
    $("checkout-pedido-numero").textContent = "Pedido #" + pedido.id + " recebido pelo balcão.";
    $("checkout-recibo-total").textContent = moeda.format(pedido.total);
    for (const item of pedido.itens) {
      const li = elemento("li", "checkout-item");
      li.append(elemento("span", "checkout-item-nome", item.quantidade + " × " + item.nomeProduto),
        elemento("strong", null, moeda.format(item.subtotal)));
      $("checkout-recibo-itens").append(li);
    }
    const avisos = [];
    if (Math.round(pedido.total * 100) !== totalAnterior)
      avisos.push("O total calculado pelo balcão mudou após a última consulta.");
    if (aviso) avisos.push(aviso);
    const el = $("checkout-recibo-aviso");
    el.textContent = avisos.join(" ");
    el.hidden = !avisos.length;
    avisar("");
    $("checkout-recibo-titulo").focus();
  }
  async function mandar() {
    if (enviando || carregando || confirmado || envioIncerto || !$("confirmar-pedido").matches(":enabled")) return;
    const vistos = itens;
    const catalogoVisto = produtos;
    try {
      const atuais = ler();
      if (chave(atuais) !== chave(vistos)) {
        itens = atuais;
        avisar("Sua comanda mudou em outra aba. Confira os itens antes de confirmar.");
        await carregar();
        return;
      }
    } catch {
      erroLocal = "O navegador não permitiu consultar sua comanda. Nenhum pedido foi enviado.";
      renderizar();
      return;
    }

    enviando = true;
    avisar("");
    renderizar();
    let postIniciado = false;
    try {
      await atualizarCatalogo();
      const alterado = vistos.some(item => {
        const novo = produtos.get(item.produtoId), anterior = catalogoVisto.get(item.produtoId);
        return !novo || !anterior || centavos(novo) !== centavos(anterior) || novo.nome !== anterior.nome;
      });
      if (alterado) {
        avisar("O cardápio foi atualizado. Confira os preços e a disponibilidade antes de confirmar.", true);
        return;
      }
      if (chave(ler()) !== chave(vistos)) {
        itens = ler();
        avisar("Sua comanda mudou em outra aba. Confira os itens antes de confirmar.");
        return;
      }
      postIniciado = true;
      const resposta = await fetch("/api/pedidos", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itens: vistos.map(({ produtoId, quantidade }) => ({ produtoId, quantidade })) })
      });
      if (!resposta.ok) {
        postIniciado = resposta.status >= 500;
        const problema = await resposta.json().catch(() => ({}));
        if (resposta.status === 400) {
          try { await atualizarCatalogo(); } catch { /* bloqueia o envio até conferir os preços */ }
        }
        if (postIniciado) throw new Error("Não foi possível confirmar.");
        avisar(typeof problema.detail === "string" ? problema.detail :
          resposta.status === 429 ? "Muitas tentativas. Aguarde um minuto antes de tentar novamente." :
          "Não foi possível enviar a comanda. Confira seus itens e tente novamente.", true);
        return;
      }
      const pedido = await resposta.json();
      if (!Number.isInteger(pedido.id) || typeof pedido.total !== "number" || !Array.isArray(pedido.itens)) {
        throw new Error("Resposta do pedido incompleta.");
      }
      let aviso = "";
      try {
        if (chave(ler()) === chave(vistos)) armazenamento.limpar();
        else aviso = "Os itens alterados em outra aba continuam na comanda.";
      } catch {
        aviso = "O pedido foi recebido, mas não foi possível limpar a comanda neste navegador. Evite enviá-la novamente.";
      }
      mostrarRecibo(pedido, subtotal(vistos, produtos), aviso);
    } catch {
      if (postIniciado) {
        envioIncerto = true;
        avisar("Não foi possível confirmar se o balcão recebeu o pedido. Consulte seus pedidos no perfil ou confirme com o balcão antes de tentar novamente.", true);
      } else {
        avisar("Não foi possível conferir sua comanda agora. Nenhum pedido foi enviado.", true);
      }
    } finally {
      enviando = false;
      if (!confirmado) {
        sincronizarItens();
        renderizar();
        if (document.activeElement === document.body) {
          const confirmar = $("confirmar-pedido");
          (confirmar.disabled ? $("checkout-itens-titulo") : confirmar).focus({ preventScroll: true });
        }
      }
    }
  }
  async function acionarEnvio() {
    if (solicitandoEnvio || enviando || confirmado || envioIncerto) return;
    solicitandoEnvio = true;
    let iniciou = false;
    try {
      if (navigator.locks) {
        await navigator.locks.request("lume-de-rua:checkout", { ifAvailable: true }, async lock => {
          if (!lock) {
            avisar("A comanda já está sendo enviada em outra aba. Aguarde a confirmação por lá.");
            return;
          }
          iniciou = true;
          await mandar();
        });
      } else {
        iniciou = true;
        await mandar();
      }
    } catch {
      if (!iniciou) await mandar();
    } finally {
      solicitandoEnvio = false;
    }
  }
  $("checkout-tentar").addEventListener("click", async () => {
    avisar("");
    await carregar();
    if ($("checkout-tentar").hidden && document.activeElement === document.body) {
      const confirmar = $("confirmar-pedido");
      (confirmar.disabled ? $("checkout-itens-titulo") : confirmar).focus();
    }
  });
  $("confirmar-pedido").addEventListener("click", acionarEnvio);
  window.addEventListener("storage", evento => {
    if (evento.key != null && evento.key !== armazenamento?.chave) return;
    if (!enviando && !confirmado) carregar();
  });
  window.addEventListener("pageshow", evento => {
    if (evento.persisted) {
      carregar();
      consultarPerfil();
    }
  });
  carregar();
  consultarPerfil();
})();
