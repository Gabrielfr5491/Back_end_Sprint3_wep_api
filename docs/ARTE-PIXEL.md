# Direção visual · Pixelrante

A marca Pixelrante usa um monograma P em pixel art: a haste é menta e o miolo sugere as camadas de um lanche. O contorno violeta e o pequeno detalhe âmbar remetem a um sprite de arcade. O letreiro da fachada usa letras que foram desenhadas em uma grade de 5 × 7.

- A fachada é desenhada em uma grade de 192 × 120 e cada produto usa um sprite em uma grade de 32 × 32. Os seis itens de demonstração têm ilustrações próprias; itens novos usam o sprite de sua categoria.
- Em `Lanchonete.Api/wwwroot/arte/ui/` estão 47 sprites locais: molduras, cartões, etiquetas, estados de botão, ícones, azulejos, campos, linhas e a comanda do carrinho. As molduras usam CSS `border-image`, que estica os lados sem distorcer os cantos.
- Os títulos e preços usam **Pixelify Sans**, distribuída com a [SIL Open Font License](../Lanchonete.Api/wwwroot/vendor/pixelify/OFL.txt); a fonte também está na pasta do projeto. Textos, valores e controles continuam em HTML, sem perder seleção, navegação por teclado ou leitura por tecnologia assistiva.
- A página inicial exibe só o carrossel e o cardápio, em largura total. O botão Carrinho no topo leva à comanda na página de finalização.
- Campainha, prato, bloco de comanda, caixa registradora e copo com gelo substituem símbolos genéricos. O acesso da equipe fica no rodapé, separado da navegação de clientes.
- A vitrine tem três destaques no carrossel. O carrossel avança a cada cinco segundos, pode ser pausado manualmente e respeita a preferência por movimento reduzido. O checkout e a conta de cliente reutilizam as molduras e os sprites da loja.

## Revisão dos fluxos

- O botão de reprodução volta a avançar os destaques também em telas de toque; os slides compartilham altura para que o cardápio não se desloque durante a troca.
- A finalização relê o carrinho após buscas pendentes, avisa quando não consegue conferir os valores e desabilita a confirmação até a conferência voltar a funcionar. Em navegadores com Web Locks, duas abas não enviam a mesma comanda simultaneamente.
- O navegador revalida HTML, JavaScript, CSS e SVG para não combinar uma página nova com controles de uma versão anterior.
