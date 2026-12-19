# Marca SupplyChainAI

## Arquivos

| Arquivo                                             | Para que serve                                                                               |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `supplychain-ai-logo-original.png`                  | Imagem original (gerada por IA, 1024 px, fundo texturizado). Fonte para refazer o recorte.   |
| `extract-mark.py`                                   | Script (Python + Pillow) que recorta o símbolo, tira o fundo e repinta nas 3 cores da marca. |
| `apps/web/src/assets/brand/supplychain-ai-mark.png` | Símbolo com fundo transparente (256 px), usado na sidebar.                                   |
| `apps/web/public/favicon.png`                       | Símbolo em 64 px, usado como favicon.                                                        |

O nome "SupplyChainAI" na sidebar é **texto real** (acessível e nítido em qualquer tamanho),
não a imagem do nome. O símbolo tem azul-marinho, então na sidebar escura ele fica sobre um
bloco claro (`bg-foreground`).

Limitação: a fonte é um raster borrado, então o contorno do símbolo é levemente macio. Em 36 a
44 px não aparece. Para impressão ou tamanhos grandes, vale pedir o vetor (SVG) ao designer.

Para refazer o recorte: `python docs/brand/extract-mark.py <imagem> <pasta-de-saída>`.

## Paleta

A paleta é uma **escala de tons por família**, não cinco cores usadas a 100%. O brilho máximo
fica para o que importa; o resto desce por degraus. Os cinco papéis da marca estão em negrito.

| Família   | Degraus (hex)                                                                                                                                                                                                      |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Slate     | **950 `#090D16` Slate Void** · **900 `#0F172A` Obsidian Slate** · 850 `#141D31` · 800 `#1B2740` · 700 `#2A3A57` · 600 `#566784` · 400 `#8B9BB5` · 300 `#B4C0D4` · 200 `#DCE3EE` · **50 `#F8FAFC` Crisp Alabaster** |
| Ciano     | 400 `#38BDF8` · **500 `#0EA5E9` Signal Cyan**                                                                                                                                                                      |
| Esmeralda | **500 `#10B981` Ledger Emerald**                                                                                                                                                                                   |

Os degraus ficam como variáveis (`--slate-*`, `--cyan-*`, `--emerald-500`) em
`apps/web/src/index.css`, e os tokens do shadcn (`--background`, `--card`, `--primary`...) apontam
para eles no tema `.dark`. Nenhuma tela usa hex solto.

### Hierarquia por tom

| Papel                                         | Degrau                                              | Contraste (sobre Obsidian) |
| --------------------------------------------- | --------------------------------------------------- | -------------------------- |
| Títulos e KPIs                                | Alabaster 50                                        | 17:1                       |
| Texto do corpo                                | Slate 200                                           | 13,8:1                     |
| Texto secundário                              | Slate 400                                           | 6,3:1                      |
| Canvas / cards / sidebar                      | Void 950 / Obsidian 900 / 900                       |                            |
| Elevado (popover, hover, cabeçalho de tabela) | Slate 850                                           |                            |
| Borda / borda de campo                        | Slate 800 / Slate 600                               | 1,3:1 / 3,1:1              |
| Ação e rota ativa                             | Ciano 500 (botão) · tinta de 15% + ciano 400 (menu) | 6,4:1                      |
| No prazo                                      | Esmeralda 500                                       | 7,0:1                      |
| Atraso · ressalva · informação                | `#E87979` · `#E8B84A` · `#5BB8F0`                   | 6,3 a 9,7:1                |

Regras: preenchimento de cor entra como **tinta** (10 a 25%), e só botão usa o tom cheio. Texto
sobre ciano ou esmeralda sólido usa Slate Void (7:1); branco sobre ciano daria 2,8:1. Os estados
intermediários do pedido (faturado, em processamento, aprovado) usam tons frios da mesma família,
sem matizes novos.

### Fora do escopo desta entrega

Só o tema escuro foi desenhado e conferido (o `<html>` já nasce com `class="dark"`). Os tokens do
tema claro continuam no CSS, mas não estão em uso, não foram revisados e não há alternador.
