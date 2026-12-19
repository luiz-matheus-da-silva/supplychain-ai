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
fica para o que importa; o resto desce por degraus. As superfícies são o **azul-marinho do
símbolo** (matiz ~220°), e não um cinza neutro: a primeira versão, com Slate Void `#090D16` e
Obsidian Slate `#0F172A`, era escura demais e os degraus quase não se distinguiam.

| Família | Degraus (hex)                                                                                                                                                                                                                      |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Navy    | 950 `#0C1526` sidebar · 900 `#101B2F` canvas · 850 `#17243B` cards · 800 `#1E2D49` elevado · 700 `#2C3E5E` borda · 600 `#5D7196` borda de campo · 400 `#9FB0CC` · 300 `#C3D0E4` · 200 `#E6EDF7` · **50 `#F8FAFC` Crisp Alabaster** |
| Ciano   | 400 `#38BDF8` · **500 `#0EA5E9` Signal Cyan**                                                                                                                                                                                      |
| Estados | esmeralda `#25C19A` (Ledger Emerald, um passo mais frio) · vermelho `#EC5B5F` · âmbar `#E0A82E`                                                                                                                                    |

Os degraus ficam como variáveis (`--navy-*`, `--cyan-*`, `--emerald-500`, `--red-500`,
`--amber-500`) em `apps/web/src/index.css`, e os tokens do shadcn (`--background`, `--card`,
`--primary`...) apontam para eles no tema `.dark`. Nenhuma tela usa hex solto.

### Validação das cores de estado

Ciano, vermelho e esmeralda são as três cores que aparecem juntas em gráficos (atraso × no
prazo). Rodadas no validador da skill `dataviz`, no escuro, contra o card `#17243B`:

| Verificação                        | Resultado                                                        |
| ---------------------------------- | ---------------------------------------------------------------- |
| Separação para daltonismo (deutan) | 8,4 (meta ≥ 8). Com o esmeralda original `#10B981` caía para 5,3 |
| Separação para visão normal        | 31 (mínimo 15)                                                   |
| Contraste contra a superfície      | todas ≥ 3:1                                                      |
| Faixa de luminosidade              | **fora**: o esmeralda fica em L 0,725 (faixa 0,48 a 0,70)        |

O esmeralda saiu da faixa de propósito: ele também é texto (6,8:1 no card) e precisa de brilho.
Mesmo assim os gráficos nunca dependem só da cor: cada parte leva rótulo com número, ícone ou
espaço de 2 px entre os segmentos.

### Hierarquia por tom

| Papel                                         | Degrau                                           | Contraste (sobre o card) |
| --------------------------------------------- | ------------------------------------------------ | ------------------------ |
| Títulos e KPIs                                | Alabaster 50                                     | 15:1                     |
| Texto do corpo                                | Navy 200                                         | 13,2:1                   |
| Texto secundário                              | Navy 400                                         | 7,1:1                    |
| Canvas / cards / sidebar                      | Navy 900 / 850 / 950                             |                          |
| Elevado (popover, hover, cabeçalho de tabela) | Navy 800                                         |                          |
| Borda de campo                                | Navy 600                                         | 3,2:1                    |
| Ação e rota ativa                             | Ciano 500 (botão) · tinta 15% + ciano 400 (menu) | 5,6:1 e 7,3:1            |
| No prazo · atraso · ressalva · informação     | `#25C19A` · `#EC5B5F` · `#E0A82E` · `#38BDF8`    | 4,6 a 7,3:1              |

Regras: preenchimento de cor entra como **tinta** (10 a 25%), e só botão usa o tom cheio. Texto
sobre ciano sólido usa Navy 950 (6,6:1); branco sobre ciano daria 2,8:1. Os estados intermediários
do pedido (faturado, em processamento, aprovado) usam tons frios da mesma família, sem matizes novos.

### Fora do escopo desta entrega

Só o tema escuro foi desenhado e conferido (o `<html>` já nasce com `class="dark"`). Os tokens do
tema claro continuam no CSS, mas não estão em uso, não foram revisados e não há alternador.
