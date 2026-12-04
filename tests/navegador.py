"""Teste de interface: pip install playwright; playwright install chromium; python tests/navegador.py."""
import json
import os
import re
import secrets
import uuid
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

BASE = os.getenv("BASE_URL", "http://localhost:5080")
OUTPUT = Path(os.getenv("EVIDENCIAS_DIR", "docs/evidencias"))
OUTPUT.mkdir(parents=True, exist_ok=True)

with sync_playwright() as pw:
    caminho = os.getenv("CHROMIUM_EXECUTABLE")
    browser = pw.chromium.launch(executable_path=caminho) if caminho else pw.chromium.launch()
    autoplay = browser.new_page(viewport={"width": 1320, "height": 980})
    autoplay.clock.install()
    autoplay.goto(BASE)
    expect(autoplay.get_by_role("button", name="Pausar carrossel")).to_be_visible()
    expect(autoplay.locator('[data-vitrine-pagina="0"]')).to_have_attribute("aria-current", "true")
    autoplay.clock.run_for(5200)
    expect(autoplay.locator('[data-vitrine-pagina="1"]')).to_have_attribute("aria-current", "true")
    autoplay.get_by_role("button", name="Pausar carrossel").click()
    autoplay.clock.run_for(6000)
    expect(autoplay.locator('[data-vitrine-pagina="1"]')).to_have_attribute("aria-current", "true")
    autoplay.close()

    page = browser.new_page(viewport={"width": 1320, "height": 980}, reduced_motion="reduce")
    page.goto(BASE)
    expect(page.get_by_role("heading", name="Cardápio", exact=True)).to_be_visible()
    expect(page.locator(".produto-art img")).to_have_count(6)
    assert page.locator("main > section").evaluate_all("(sections) => sections.map(x => x.id)") == ["vitrine-carrossel", "cardapio"]
    expect(page).to_have_title(re.compile("Pixelrante"))
    for url in ("/", "/loja.js?v=pixelrante-1", "/marca.svg?v=pixelrante-1"):
        resp = page.request.get(BASE + url)
        assert resp.ok and "no-cache" in resp.headers.get("cache-control", ""), url
    expect(page.get_by_role("button", name="Reproduzir carrossel")).to_be_visible()
    assert not re.search(r"\bsprint\b|atividade acad[eê]mica|projeto acad[eê]mico", page.locator("body").inner_text(), re.I)
    page.evaluate("document.fonts.ready")
    assert page.evaluate("document.fonts.check('700 24px Pixelify')")
    for arquivo in ("moldura.svg", "botao-acao.svg", "cartao.svg", "comanda.svg", "carrinho.svg"):
        assert page.request.get(f"{BASE}/arte/ui/{arquivo}").ok
    for img in page.locator(".hero-arte img:visible, .produto-art img").all():
        img.evaluate("(img) => img.decode()")
        assert img.evaluate("(img) => img.naturalWidth > 0 && !img.src.includes('data:')")
    expect(page.get_by_role("link", name="Carrinho, 0 itens")).to_be_visible()
    assert page.request.get(BASE + "/api/clientes/perfil").status == 401
    page.get_by_role("button", name="Próximo destaque").click()
    expect(page.get_by_role("link", name="Ver lanches")).to_be_visible()
    page.get_by_role("button", name="Próximo destaque").click()
    page.get_by_role("link", name="Ver bebidas").click()
    expect(page.locator(".produto")).to_have_count(3)
    expect(page.get_by_role("button", name="Bebidas", exact=True)).to_have_attribute("aria-pressed", "true")
    page.get_by_role("button", name="Lanches", exact=True).click()
    expect(page.locator(".produto")).to_have_count(3)
    page.get_by_role("button", name="Adicionar ao Carrinho: Smash da Casa").click()
    page.get_by_role("button", name="Adicionar ao Carrinho: Smash da Casa").click()
    page.get_by_role("button", name="Bebidas", exact=True).click()
    page.get_by_role("button", name="Adicionar ao Carrinho: Limonada da Casa").click()
    page.get_by_role("button", name="Todos", exact=True).click()
    expect(page.get_by_role("link", name="Carrinho, 3 itens")).to_be_visible()
    page.locator('[data-vitrine-pagina="0"]').click()
    page.screenshot(path=OUTPUT / "01-vitrine-e-carrinho.png", full_page=True)

    page.get_by_role("link", name="Carrinho, 3 itens").click()
    expect(page).to_have_url(re.compile(r"/checkout\.html$"))
    expect(page.get_by_role("heading", name="Finalizar pedido")).to_be_visible()
    expect(page.locator("#checkout-conta-titulo")).to_have_text("Visitante")
    expect(page.locator("#checkout-total")).to_contain_text("58,30")
    page.screenshot(path=OUTPUT / "07-revisao-do-pedido.png", full_page=True)

    email = "cliente-" + uuid.uuid4().hex[:8] + "@balcao.test"
    senha = secrets.token_urlsafe(18)
    page.get_by_role("link", name="Entrar ou criar perfil").click()
    page.get_by_role("button", name="Criar perfil", exact=True).click()
    page.get_by_label("Nome", exact=True).fill("Cliente de teste")
    page.locator("#novo-email").fill(email)
    page.locator("#nova-senha").fill(senha)
    page.get_by_role("button", name="Criar minha conta").click()
    expect(page.get_by_role("heading", name="Meus pedidos")).to_be_visible()
    assert page.request.get(BASE + "/api/clientes/perfil").json()["email"] == email
    assert page.request.get(BASE + "/api/pedidos").status in {401, 403}
    page.get_by_role("link", name="Voltar para finalizar").click()
    expect(page.locator("#checkout-conta-titulo")).to_contain_text("Cliente de teste")
    expect(page.locator("#checkout-total")).to_contain_text("58,30")
    with page.expect_response(lambda r: r.url.endswith("/api/pedidos") and r.request.method == "POST") as checkout:
        page.get_by_role("button", name="Confirmar pedido").click()
    response = checkout.value
    assert response.status == 201
    assert response.request.post_data_json == {"itens": [
        {"produtoId": 1, "quantidade": 2}, {"produtoId": 4, "quantidade": 1}
    ]}
    pedido = response.json()
    assert pedido["total"] == 58.30
    expect(page.locator("#checkout-recibo")).to_contain_text(f"#{pedido['id']}")
    expect(page.locator("#checkout-recibo-total")).to_contain_text("58,30")
    assert page.evaluate("BalcaoCarrinho.ler().length") == 0
    page.screenshot(path=OUTPUT / "02-pedido-confirmado.png", full_page=True)

    page.goto(BASE + "/perfil.html")
    expect(page.get_by_role("heading", name="Meus pedidos")).to_be_visible()
    assert [item["id"] for item in page.request.get(BASE + "/api/clientes/pedidos").json()] == [pedido["id"]]
    page.screenshot(path=OUTPUT / "08-perfil-e-historico.png", full_page=True)
    page.get_by_role("button", name="Sair da conta").click()
    expect(page.get_by_role("button", name="Entrar na minha conta")).to_be_visible()
    assert page.request.get(BASE + "/api/clientes/perfil").status == 401
    page.locator("#login-email").fill(email)
    page.locator("#login-senha").fill(senha)
    page.get_by_role("button", name="Entrar na minha conta").click()
    expect(page.get_by_role("heading", name="Meus pedidos")).to_be_visible()

    visitante = browser.new_page()
    visitante.goto(BASE)
    visitante.get_by_role("button", name="Adicionar ao Carrinho: Guaraná").click()
    visitante.get_by_role("link", name="Carrinho, 1 item").click()
    expect(visitante.locator("#checkout-conta-titulo")).to_have_text("Visitante")
    visitante.get_by_role("button", name="Confirmar pedido").click()
    expect(visitante.locator("#checkout-recibo-total")).to_contain_text("6,00")
    assert visitante.request.get(BASE + "/api/clientes/pedidos").status == 401
    credenciais = {"nome": "Outro cliente", "email": "outro-" + uuid.uuid4().hex[:8] + "@balcao.test", "senha": senha}
    assert visitante.request.post(BASE + "/api/clientes", data=credenciais).status == 201
    assert visitante.request.get(BASE + "/api/clientes/pedidos").json() == []
    assert visitante.request.post(BASE + "/api/clientes", data={**credenciais, "email": credenciais["email"].upper()}).status == 409
    visitante.close()

    page.goto(BASE)
    page.get_by_role("link", name="Painel da loja").click()
    page.get_by_label("Usuário", exact=True).fill("admin")
    page.get_by_label("Senha", exact=True).fill(os.environ["Admin__Senha"])
    page.get_by_role("button", name="Entrar no painel").click()
    historico = page.locator("#pedidos tr").filter(has_text=f"#{pedido['id']}")
    expect(historico).to_contain_text("58,30")
    assert not re.search(r"\bsprint\b|atividade acad[eê]mica|projeto acad[eê]mico", page.locator("body").inner_text(), re.I)
    expect(historico).to_contain_text("2× Smash da Casa")
    historico.get_by_role("button", name="Iniciar preparo").click()
    expect(historico).to_contain_text("Em preparo")
    historico.get_by_role("button", name="Concluir").click()
    expect(historico).to_contain_text("Concluído")

    page.get_by_label("Nome", exact=True).fill("Suco de Manga QA")
    page.get_by_label("Categoria", exact=True).select_option("Bebida")
    page.get_by_label("Preço (R$)", exact=True).fill("8.90")
    page.get_by_label("Descrição", exact=True).fill("Suco cadastrado no teste da interface.")
    page.get_by_role("button", name="Cadastrar produto").click()
    linha = page.locator("#produtos tr").filter(has_text="Suco de Manga QA")
    expect(linha).to_contain_text("8,90")
    linha.get_by_role("button", name="Editar").click()
    page.get_by_label("Preço (R$)", exact=True).fill("9.90")
    page.get_by_role("button", name="Salvar alterações").click()
    expect(linha).to_contain_text("9,90")
    page.locator("#historico").scroll_into_view_if_needed()
    page.screenshot(path=OUTPUT / "03-painel-e-historico.png", full_page=True)
    page.once("dialog", lambda dialog: dialog.accept())
    linha.get_by_role("button", name="Excluir").click()
    expect(linha).to_have_count(0)

    mobile = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=1, is_mobile=True, has_touch=True, reduced_motion="reduce")
    mobile.goto(BASE)
    expect(mobile.locator(".produto")).to_have_count(6)
    assert mobile.evaluate("document.documentElement.scrollWidth === window.innerWidth")
    mobile.screenshot(path=OUTPUT / "04-vitrine-mobile.png", full_page=True)
    mobile.get_by_role("button", name="Adicionar ao Carrinho: Smash da Casa").click()
    atalho = mobile.get_by_role("link", name="Carrinho, 1 item")
    expect(atalho).to_be_visible()
    mobile.screenshot(path=OUTPUT / "06-atalho-carrinho-mobile.png")
    atalho.click()
    expect(mobile).to_have_url(re.compile(r"/checkout\.html$"))
    expect(mobile.locator("#checkout-total")).to_contain_text("24,90")
    mobile.goto(BASE)
    expect(mobile.get_by_role("link", name="Carrinho, 1 item")).to_be_visible()
    mobile.set_viewport_size({"width": 320, "height": 740})
    assert mobile.evaluate("document.documentElement.scrollWidth === window.innerWidth")

    page.goto(BASE + "/swagger/index.html")
    expect(page.locator(".swagger-ui .info .title")).to_contain_text("Pixelrante | API Lanchonete")
    page.screenshot(path=OUTPUT / "05-swagger.png", full_page=True)
    (OUTPUT / "pedido-verificado.json").write_text(json.dumps(
        {"pedidoId": pedido["id"], "total": pedido["total"], "statusNoPainel": "Concluido"},
        ensure_ascii=False, indent=2) + "\n")
    print(f"OK: carrossel automático e pausa, início sem comanda, filtros, checkout #{pedido['id']}, visitante, criação de perfil, login, isolamento de pedidos, painel, atalho móvel e Swagger.")
