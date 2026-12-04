"use strict";

(() => {
  const vitrine = document.getElementById("vitrine-carrossel");
  if (!vitrine) return;
  const slides = [...vitrine.querySelectorAll(".vitrine-slide")];
  const paginas = [...vitrine.querySelectorAll("[data-vitrine-pagina]")];
  const aviso = vitrine.querySelector("[data-vitrine-aviso]");
  const controles = vitrine.querySelector("[data-vitrine-controles]");
  if (slides.length < 2 || !controles || paginas.length !== slides.length || !aviso) return;

  const movimentoReduzido = window.matchMedia("(prefers-reduced-motion: reduce)");
  const pausa = document.createElement("button");
  const intervalo = 5000;
  let atual = 0;
  let rodar = !movimentoReduzido.matches;
  let mouseDentro = vitrine.matches(":hover");
  let vitrineVisivel = !("IntersectionObserver" in window);
  let timer = 0;

  pausa.type = "button";
  pausa.className = "botao-contorno vitrine-rotacao";
  pausa.setAttribute("aria-controls", "vitrine-paineis");
  controles.prepend(pausa);

  function mostrar(indice, anunciar = true) {
    const proximo = (indice + slides.length) % slides.length;
    if (proximo === atual) return;
    atual = proximo;
    slides.forEach((slide, posicao) => {
      slide.hidden = slide.inert = posicao !== atual;
    });
    paginas.forEach((pagina, posicao) => {
      if (posicao === atual) pagina.setAttribute("aria-current", "true");
      else pagina.removeAttribute("aria-current");
    });
    if (anunciar) {
      aviso.textContent = `Destaque ${atual + 1} de ${slides.length}: ${slides[atual].dataset.legenda}`;
    }
  }

  function atualizarControle() {
    const acao = rodar ? "Pausar carrossel" : "Reproduzir carrossel";
    pausa.setAttribute("aria-label", acao);
    pausa.title = acao;
    pausa.dataset.rotacao = rodar ? "pausa" : "play";
  }

  function focoProtegido() {
    const foco = document.activeElement;
    if (!foco || !vitrine.contains(foco)) return false;
    // A ação dentro do slide pode desaparecer. Os controles, porém, são fixos:
    // um toque que deixa foco no botão Reproduzir não deve impedir a rotação.
    return Boolean(foco.closest(".vitrine-slide")) || foco.matches(":focus-visible");
  }

  function podeRodar() {
    return rodar && !mouseDentro && !focoProtegido() && vitrineVisivel && !document.hidden;
  }

  function programar() {
    window.clearTimeout(timer);
    timer = 0;
    if (!podeRodar()) return;
    timer = window.setTimeout(() => {
      if (podeRodar()) mostrar(atual + 1, false);
      programar();
    }, intervalo);
  }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entrada]) => {
      vitrineVisivel = entrada.isIntersecting;
      programar();
    }).observe(vitrine);
  }

  movimentoReduzido.addEventListener("change", (evento) => {
    if (evento.matches) rodar = false;
    atualizarControle();
    programar();
  });

  pausa.addEventListener("click", () => {
    rodar = !rodar;
    atualizarControle();
    programar();
  });

  vitrine.addEventListener("pointerenter", (evento) => {
    if (evento.pointerType !== "mouse" && evento.pointerType !== "pen") return;
    mouseDentro = true;
    programar();
  });
  vitrine.addEventListener("pointerleave", (evento) => {
    if (evento.pointerType !== "mouse" && evento.pointerType !== "pen") return;
    mouseDentro = false;
    programar();
  });
  vitrine.addEventListener("focusin", programar);
  vitrine.addEventListener("focusout", programar);
  document.addEventListener("visibilitychange", programar);

  slides.forEach(slide => { slide.inert = slide.hidden; });
  controles.hidden = false;
  atualizarControle();
  programar();

  vitrine.addEventListener("click", (event) => {
    const direcao = event.target.closest("[data-vitrine-direcao]");
    const pagina = event.target.closest("[data-vitrine-pagina]");
    const link = event.target.closest("[data-vitrine-filtro]");
    if (direcao) mostrar(atual + Number(direcao.dataset.vitrineDirecao));
    if (pagina) mostrar(Number(pagina.dataset.vitrinePagina));
    if (direcao || pagina) programar();
    if (link && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      link.dispatchEvent(new CustomEvent("balcao:filtro", {
        bubbles: true,
        detail: link.dataset.vitrineFiltro
      }));
    }
  });

  controles.addEventListener("keydown", (event) => {
    if (event.target === pausa || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const alvos = { ArrowLeft: atual - 1, ArrowRight: atual + 1, Home: 0, End: slides.length - 1 };
    mostrar(alvos[event.key]);
    paginas[atual].focus();
    programar();
  });
})();
