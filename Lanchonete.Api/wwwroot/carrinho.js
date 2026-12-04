"use strict";
(() => {
  const chave = "balcao03.carrinho.v1";
  const normalizar = dados => {
    if (!Array.isArray(dados)) return [];
    const ids = new Map();
    for (const item of dados) {
      const id = item?.produtoId;
      const qtd = item?.quantidade;
      if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647 || !Number.isSafeInteger(qtd) || qtd <= 0) continue;
      if (!ids.has(id) && ids.size >= 50) continue;
      ids.set(id, Math.min(99, (ids.get(id) || 0) + qtd));
    }
    return Array.from(ids, ([produtoId, quantidade]) => ({ produtoId, quantidade }));
  };

  window.BalcaoCarrinho = Object.freeze({
    ler() {
      const bruto = localStorage.getItem(chave);
      if (!bruto) return [];
      try { return normalizar(JSON.parse(bruto)); }
      catch { return []; }
    },
    salvar(itens) {
      const dados = normalizar(itens);
      if (dados.length) localStorage.setItem(chave, JSON.stringify(dados));
      else localStorage.removeItem(chave);
    },
    limpar() { localStorage.removeItem(chave); },
    chave
  });
})();
