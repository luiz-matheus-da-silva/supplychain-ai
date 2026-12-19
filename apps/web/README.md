# SupplyChainAI — Frontend

Interface da plataforma, sobre os dados históricos do _Brazilian E-Commerce Public Dataset by Olist_.

## Tecnologias

React 19, TypeScript, Vite, Tailwind CSS 4, shadcn/ui, React Router, TanStack Query, Recharts, Zod,
Lucide. Testes com Vitest e React Testing Library.

## Estrutura

```
src/
  app/          layout, rotas e providers
  components/
    ui/         shadcn/ui (gerado pela CLI)
    shared/     composições reutilizadas entre páginas
  features/     dashboard, orders, products, categories, sellers, deliveries, ai-insights
  hooks/        filtros na URL e detecção de mobile
  lib/          cliente HTTP, paginação e formatação
  test/         testes e simulação da API
```

Marca, logo e paleta (escalas de tom e papéis): [`docs/brand/README.md`](../../docs/brand/README.md).

Cada feature tem `api.ts` (schema Zod, tipos e hook) e a página.

## Como rodar (a partir da raiz do repositório)

```bash
npm install
docker compose up -d                               # PostgreSQL
cp .env.example .env                               # ajuste DATABASE_URL (porta 5433 no compose) e JWT_SECRET
npm run db:migrate
npm run import:dataset --workspace apps/api        # CSVs do Olist em data/olist/raw
npm run dev:api                                    # http://localhost:3000
cp apps/web/.env.example apps/web/.env
npm run dev:web                                    # http://localhost:5173
```

## Configuração

| Variável            | Onde            | Padrão                  |
| ------------------- | --------------- | ----------------------- |
| `VITE_API_BASE_URL` | `apps/web/.env` | `http://localhost:3000` |
| `CORS_ORIGIN`       | `.env` da raiz  | `http://localhost:5173` |

Se o frontend rodar em outra porta ou domínio, ajuste `CORS_ORIGIN`.

## Qualidade

```bash
npm test --workspace apps/web        # não depende de API, banco nem Ollama
npm run typecheck                    # todos os workspaces
npm run build --workspace apps/web
```

## Limitações conhecidas

- **Fuso:** a importação gravou os horários convertidos para UTC e a API converte de novo ao ler. Em
  uma máquina em São Paulo, os horários aparecem 3 h depois do valor do CSV, e os filtros de período
  podem incluir ou excluir pedidos próximos da meia-noite. A comparação de atraso não é afetada.
- A API não fornece séries temporais, por isso não há gráfico de evolução mensal.
- "Amostra pequena" (menos de 30 entregas elegíveis) é uma convenção de leitura da interface.
- AI Insights ainda não tem endpoints: nada é executado nem simulado.
