# 06 - Arquitetura

[← Índice](README.md) · Anterior: [05](05-regras-de-negocio-e-metricas.md) · Próximo: [07 - Workflows de IA](07-workflows-de-ia.md)

## 7. Arquitetura lógica

### 7.1 Componentes

| Camada         | Tecnologia                               | Responsabilidade                                                    |
| -------------- | ---------------------------------------- | ------------------------------------------------------------------- |
| Frontend       | React + TypeScript + Vite + shadcn/ui    | Dashboard, filtros, tabelas, detalhes e visualização de análises.   |
| API            | Node.js + Fastify + TypeScript           | HTTP, validação, autenticação opcional, autorização e documentação. |
| Aplicação      | Módulos de domínio/serviços              | Regras de negócio, casos de uso e coordenação de consultas.         |
| Persistência   | PostgreSQL + Drizzle ORM                 | Dados Olist transformados, usuários, importações e análises.        |
| IA             | LangChain.js + LangGraph + Ollama        | Classificação, síntese, análise estruturada e workflows.            |
| Infraestrutura | Docker Compose                           | Subir banco e serviços auxiliares localmente.                       |
| Qualidade      | Vitest + Fastify Inject + GitHub Actions | Testes e integração contínua.                                       |

### 7.2 Organização sugerida do repositório

```text
supplychain-ai/
  apps/
    api/
      src/
        modules/
          orders/
          products/
          sellers/
          deliveries/
          analytics/
        graphs/
          delivery-intelligence/
          seller-intelligence/
          demand-intelligence/
        infrastructure/
          database/
          llm/
        shared/
        server.ts
    web/
      src/
        features/
          dashboard/
          orders/
          products/
          sellers/
          deliveries/
          ai-insights/
        components/
        hooks/
        lib/
        routes/
  packages/
    shared/
      src/
        schemas/
        types/
  data/
    olist/raw/             # arquivos locais, fora do Git
  scripts/
    validate-dataset.ts
    import-olist.ts
  docker-compose.yml
  package.json
```

> **Nota (fora do PDF original):** esta é uma organização _sugerida_. A implementação atual do
> backend adotou camadas (`application/`, `infrastructure/`, `presentation/`, `composition/`) em vez
> de `modules/` e `graphs/`, e os scripts ficam em `apps/api/src/scripts/`. A estrutura real está
> descrita no [README principal](../../README.md#arquitetura).

### 7.3 Diretrizes de dependência

- Rotas HTTP **não** devem conter consultas SQL complexas ou regras de análise.
- Nós LangGraph devem chamar serviços/casos de uso; **não** devem espalhar acesso direto ao banco.
- Repositórios encapsulam consultas e persistência.
- Schemas compartilhados podem definir contratos entre frontend e API.
- O frontend **não** deve acessar PostgreSQL nem o Ollama diretamente.
- O acesso do LLM aos dados deve ocorrer por ferramentas explícitas e de escopo limitado.
