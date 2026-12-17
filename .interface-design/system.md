# SupplyChainAI: sistema de interface

Decisões já tomadas. A skill `interface-design` lê este arquivo antes de qualquer tela e **segue o que está aqui**.
Fonte da verdade dos tokens: `apps/web/src/index.css`.

## Direção e público

- Painel de inteligência logística, para quem analisa prazo, atraso e vendedores.
- Sensação: papel de expedição. Denso, calmo e legível. Ferramenta de trabalho.
- Assinatura: **prometido × entregue** (`DeliveryStatus`, `DeliverySplit`, linha de marcos do pedido).

## Componentes

- Somente shadcn/ui (`apps/web/src/components/ui`). Compor em `components/shared`; não criar controle do zero.
- Ícones Lucide. Gráficos com `ChartContainer` + Recharts, sem animação.

## Cor, tipografia e espaço

- Só tokens semânticos. Verde = no prazo, vermelho = atraso, âmbar = ressalva sobre o dado. Um primário (petróleo).
- Inter; IBM Plex Mono para identificadores; número sempre `tabular-nums`.
- Profundidade só por borda. Base de 4 px; cartão `p-5`; entre blocos `space-y-4`/`6`.
- Tema claro apenas, por enquanto.

## Padrões

- Indicadores lado a lado: um cartão dividido por linhas finas (`StatStrip`).
- Divisão entre duas partes: barra dividida com os números escritos, não rosca.
- Listas: `DataTable` + `PaginationBar`; filtros e página na URL; texto consulta no envio.
- Toda consulta: carregando, erro com nova tentativa, vazio com "Limpar filtros" (`QueryView`).
- Ausente é "—", "Sem dados" ou "Não informado"; nunca zero.
