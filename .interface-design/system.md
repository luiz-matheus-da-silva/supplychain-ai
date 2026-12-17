# SupplyChainAI: sistema de interface

Fonte da verdade dos tokens: `apps/web/src/index.css`.

## Direção

Quem acompanha a operação quer saber onde o prazo prometido está falhando. Ferramenta densa e direta.

## Assinatura

- **Régua de prazo** (`DeliveryStatus`): marca central = prometido; ponto = entrega; satura em 15 dias.
- **Grade de 100 entregas** (`DeliveryGrid`): vermelhos = parcela atrasada.

## Cor

Interface em grafite. Cor só com significado: verde no prazo, vermelho atraso, âmbar ressalva,
azul informação. Alertas: `info`, `warning`, `destructive`.
Status do pedido (`StatusBadge`): uma cor por status, sempre com o nome escrito.

## Tipografia e espaço

Archivo (115% em títulos, 65% no número dominante, rótulos e cabeçalhos em largura normal, sem caixa alta nem espaçamento) e Spline Sans Mono
nos identificadores. Números `tabular-nums`. Base 4 px, raio 0,3 rem, profundidade só por borda.
Tema claro.

## Padrões

- Um foco por tela. Indicadores de apoio em linhas de romaneio (`Ledger`), não em caixas.
- Filtros numa faixa (`Toolbar`); listas com `DataTable` + `PaginationBar`; estado na URL.
- Toda consulta: carregando, erro com nova tentativa, vazio com "Limpar filtros".
- Somente shadcn/ui; ícones Lucide.
