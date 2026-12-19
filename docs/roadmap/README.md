# Todo list por Sprints

Fonte: `docs/Roadmap_Sprints_SupplyChain_AI.pdf` (7 Sprints) e a
[especificação de requisitos](../especificacao/README.md).

**Como ler**

- `[x]` concluído e confirmado no repositório. `[ ]` pendente.
- `(parcial)` existe uma parte; o texto depois diz o que falta.
- Itens com `RF-xxx` / `RNF-xxx` apontam para a especificação.
- O estado foi levantado em 18/12/2026 olhando o código, não só a memória. Reavalie
  ao fechar cada Sprint.

**Marco do MVP:** fim da Sprint 05, com dashboard operacional e Delivery Intelligence
executando análises com métricas reais, evidências e fallback.

## Painel geral

| Sprint | Tema                                        | Estado                                                               |
| ------ | ------------------------------------------- | -------------------------------------------------------------------- |
| 01     | Fundação e infraestrutura                   | Concluída                                                            |
| 02     | Engenharia e ingestão de dados              | Concluída                                                            |
| 03     | Backend e inteligência analítica            | Concluída                                                            |
| 04     | Frontend e dashboard operacional            | Concluída                                                            |
| 05     | Delivery Intelligence (MVP)                 | Concluída (persistência na 06)                                       |
| 06     | Seller Intelligence e histórico de análises | Concluída                                                            |
| 07     | Demand Intelligence, testes e finalização   | Em andamento (faltam a instalação limpa completa e os testes finais) |

## Definition of Done global (vale para toda Sprint)

- [ ] Código em TypeScript e responsabilidades arquiteturais respeitadas.
- [ ] Validação de entradas e tratamento de erros implementados.
- [ ] Testes pertinentes escritos e aprovados.
- [ ] Integração com os módulos existentes validada.
- [ ] Documentação técnica atualizada.
- [ ] Pipeline de CI aprovado.
- [ ] Critérios de aceite da User Story atendidos.

## Sprint 01 - Fundação e infraestrutura

**Objetivo:** estrutura técnica pronta e componentes essenciais rodando localmente.

### Tarefas

- [x] Monorepo com npm workspaces e TypeScript (`apps/api`, `apps/web`, `packages/shared`).
- [x] API com Fastify.
- [x] Frontend com React + Vite.
- [x] PostgreSQL por Docker Compose, com volume persistente (`supplychain_postgres_data`) e healthcheck.
- [x] Drizzle ORM, conexão e migrations iniciais (`0000` e `0001`).
- [x] `.env.example` na raiz e em `apps/web`, com valores fictícios.
  - [x] `.gitignore` cobre `.env` e `.env.*` (exceto o exemplo).
  - [x] Auditoria: só `.env.example` está versionado e o histórico não contém `.env`.
- [x] Vitest configurado (API e web).
- [x] Pipeline de CI com GitHub Actions (`.github/workflows/ci.yml`).
  - [x] Job de lint + typecheck.
  - [x] Job de testes da API, com PostgreSQL de verdade como serviço.
  - [x] Job de testes do frontend.
  - [x] Job de build (shared, API e web).
- [x] Ollama instalado e conversando com um modelo local (`qwen2.5vl:7b`).

### Critérios de aceite

- [x] API, frontend e PostgreSQL iniciam localmente.
- [x] Conexão com o banco e migrations funcionam.
- [x] Testes iniciais e verificações de CI passam.
- [x] Segredos não são versionados.

### Riscos

- Incompatibilidade de versões: fixar dependências.
- Consumo do Ollama: testar modelos menores antes de decidir.
- Excesso de arquitetura: manter monólito modular.

## Sprint 02 - Engenharia e ingestão de dados

**Objetivo:** importar, validar, transformar e persistir o dataset Olist.

### Tarefas

- [x] Obter e organizar os CSVs do dataset Olist.
- [x] Validar presença dos arquivos, cabeçalhos e estrutura (`validate:dataset`).
- [x] Importar para o banco com scripts de importação.
  - [x] Staging: decisão registrada de **não** criar tabelas físicas de staging, com a
        validação em memória (mappers) fazendo o papel de filtro antes da gravação. Veja
        [`docs/dados/README.md`](../dados/README.md#decisão-sem-tabelas-de-staging).
- [x] Entidades relacionais da aplicação (orders, order_items, customers, sellers,
      products, payments, reviews, geolocation, category_translation).
- [x] Idempotência da importação (`onConflictDoNothing`; geolocalização em transação).
  - [x] Teste automatizado provando que reexecutar não duplica.
- [x] Histórico de importação em `dataset_imports` (início, fim, status, contagens por
      arquivo e causas das rejeições).
- [x] Chaves, constraints e índices.
  - [x] Registros órfãos e linhas inválidas são contados como `rejected`, sem abortar.
- [x] Documentar origem dos dados e procedimento de carga ([`docs/dados/README.md`](../dados/README.md)).

### Critérios de aceite

- [x] Arquivos obrigatórios reconhecidos; inválidos geram erro claro.
- [x] Dados importados preservando relacionamentos.
- [x] Reexecutar a importação não duplica registros.
- [x] Inconsistências contabilizadas e histórico persistido.
- [x] Origem dos dados e procedimento documentados.

### Riscos

- CSV inconsistente: validar antes de transformar e registrar rejeições.
- Duplicidade em relacionamentos: chaves e constraints adequadas.
- Multiplicação de pedidos em JOINs: agregar por entidade.
- Volume de geolocalização: priorizar conforme o uso analítico.

## Sprint 03 - Backend e inteligência analítica

**Objetivo:** servir os dados por API e ter métricas determinísticas para a UI e a IA.

### Tarefas

- [x] Repositórios e serviços de consulta com Drizzle (camadas `application`/`infrastructure`).
- [x] Endpoints:
  - [x] `GET /api/dashboard/summary`
  - [x] `GET /api/deliveries/metrics`
  - [x] `GET /api/orders` e `GET /api/orders/:id`
  - [x] `GET /api/products`
  - [x] `GET /api/sellers`
- [x] Filtros, paginação e ordenação (`sortBy`/`sortOrder` com lista fixa) validados e testados em todas as listagens.
- [x] Entradas validadas com Zod.
  - [x] Formato único de resposta e de erro em todas as rotas.
- [x] Cálculos oficiais documentados e testados com cenário controlado
      ([`docs/api/README.md`](../api/README.md#métricas-oficiais-definições)):
  - [x] Taxa de atraso e entregas no prazo (`lateDeliveryRate`, `onTimeDeliveryRate`).
  - [x] Tempo de entrega (`averageDeliveryDays`).
  - [x] Receita de itens e valor de frete.
  - [x] Nota média de avaliações.
- [x] Health check (`/health`) e logs estruturados (pino) com **correlation ID** (`x-request-id`).
- [x] Contratos HTTP documentados com OpenAPI/Swagger em `/docs`.
- [x] Testes de integração das rotas de consulta (validação, erros, ordenação, request id).
- [x] Testes de métricas contra PostgreSQL real, com cenário que exercita JOINs e bordas de período.
- [x] Erros inesperados não expõem stack trace nem mensagem interna (testado).

### Critérios de aceite

- [x] Endpoints principais retornam dados corretos do PostgreSQL.
- [x] Filtros, paginação e ordenação validados.
- [x] Métricas seguem definições explícitas e possuem testes.
- [x] SQL parametrizado e sem stack trace para o usuário.
- [x] OpenAPI atualizado e testes de integração passando.

### Riscos

- Métricas incorretas por JOINs: validar com cenários controlados.
- Consultas lentas: medir e indexar colunas de filtro.
- Acoplamento HTTP/banco: manter rotas, serviços e repositórios separados.
- Divergência de contratos: compartilhar schemas quando fizer sentido.

## Sprint 04 - Frontend e dashboard operacional

**Objetivo:** interface para explorar dados históricos e acompanhar indicadores.

### Tarefas

- [x] Layout principal, navegação e componentes reutilizáveis (`app-layout`, shadcn/ui).
- [x] Dashboard com KPIs e gráficos essenciais (`features/dashboard`): taxa de atraso, grade de
      entregas, pedidos, receita, frete, ticket médio, nota média e itens × frete. Não há série
      mensal porque a API não fornece séries temporais; fica como melhoria futura.
- [x] Filtro de período integrado aos endpoints analíticos (dashboard, entregas, pedidos,
      vendedores e categorias; o período vive na URL e é validado antes de ir à API).
- [x] Listagem e detalhe de pedidos (`features/orders`).
- [x] Páginas de produtos, categorias e vendedores (`features/products`, `features/categories`,
      `features/sellers`).
  - [x] Página de categorias, com o novo `GET /api/categories` (pedidos, receita e taxa de
        atraso por categoria no período, ordenável e paginado).
- [x] Visão de entregas e atrasos (`features/deliveries`).
- [x] Estados de loading, vazio, erro e sucesso em todas as telas (testados com a API simulada).
- [x] Responsividade e identificação clara de "dados históricos" (menu em gaveta no celular,
      alvos de toque maiores, aviso de dataset histórico e período no cabeçalho das páginas).
- [x] Testes dos componentes e hooks principais (45 testes em `apps/web/src/test`).

### Critérios de aceite

- [x] Dashboard consome dados reais da API e respeita os filtros.
- [x] Pedidos, produtos, categorias, vendedores e entregas podem ser explorados.
- [x] Tabelas com paginação quando aplicável.
- [x] Estados loading/empty/error/success tratados.
- [x] Interface responsiva e marcada como histórica.

> A responsividade foi conferida pelo código (breakpoints e gaveta do menu), sem passada visual
> em dispositivos reais. Vale uma olhada manual antes do vídeo/screenshots da Sprint 07.

### Riscos

- Indicadores divergentes: manter os cálculos oficiais no backend.
- Complexidade visual: começar pelas visualizações essenciais.
- Integração: validar contratos antes de finalizar componentes.
- Escopo visual: priorizar navegação e fluxos do MVP.

## Sprint 05 - Delivery Intelligence (primeiro workflow de IA, MVP)

**Objetivo:** analisar padrões históricos de atraso com LangGraph, Ollama e evidências do PostgreSQL.

### Tarefas

- [x] Integrar LangChain.js com Ollama (`ollama.client.ts`, chain com `withStructuredOutput`).
- [x] Estado do grafo e schemas de entrada/saída com Zod (`delivery-analysis.state.ts`,
      `delivery-analysis.schema.ts`, `delivery-analysis-body.schema.ts`).
- [x] Nó de consulta de métricas (`collect_delivery_metrics`).
- [x] Percentuais derivados calculados em código (`onTimeDeliveryRate`).
- [x] Nó de análise pelo LLM (`analyze_delivery_metrics`).
- [x] Endpoint `POST /api/ai/delivery-analysis` e erro 503 quando a IA não está configurada.
- [x] Inspeção no LangGraph Studio (`langgraph.json`).
- [x] Testes do grafo, da chain e da rota com mocks.
- [x] Nó de **validação** do pedido de análise (filtros) dentro do grafo.
- [x] Nó de **verificação de suficiência** dos dados (`check_data_sufficiency`: `sufficient`, `limited`, `insufficient`).
- [x] **Conditional Edges** (dados insuficientes → `insufficient_data_report`, sem LLM).
- [x] Ferramentas de leitura controlada do PostgreSQL, tipadas, sem SQL livre (o grafo só acessa
      os repositórios tipados e parametrizados; o modelo não consulta o banco nem faz tool calling).
- [x] Evidências e limitações no relatório (`findings[].evidence` e `limitations[]` no schema de saída).
- [x] **Fallback** para LLM indisponível, saída inválida e dados insuficientes
      (`degraded` no relatório, HTTP 200; ver `docs/langgraph/11-politica-de-fallback.md`).
  - [x] Limite de tentativas na saída inválida (2).
- [x] Validar números do texto contra as métricas (pós-resposta): percentuais citados precisam
      ser `lateDeliveryRate` ou `onTimeDeliveryRate`; divergência é retentada e depois degrada.
- [x] Persistir resultados da análise. **Feito na Sprint 06** (`ai_analyses` e `workflow_executions`).
- [x] Área **AI Insights** no frontend executando e exibindo a análise (Delivery, Seller e Demand).
- [x] Testes de Conditional Edges e dos cenários de fallback.

### Etapa 1 - Recortes geográficos na Delivery Intelligence (concluída)

A IA recebia só os números nacionais e não conseguia apontar onde os atrasos se concentram.
Plano, desvios e medições, com State, nós, regras, falhas e testes, em
[`docs/langgraph/12-plano-recortes-geograficos.md`](../langgraph/12-plano-recortes-geograficos.md).

- [x] Seed de teste com UF do cliente e do vendedor.
- [x] Regra pura `delivery-breakdown` (amostra mínima de 100, ordenação, diferença vs. média
      nacional e participação nos atrasos), calculada em código.
- [x] `getDeliveryBreakdowns` no repositório (UF do cliente e rota UF do vendedor → UF do
      cliente), testado em PostgreSQL real.
- [x] Nó `collect_delivery_breakdowns` entre a suficiência e a análise (não roda no caminho
      sem IA).
- [x] Prompt com regra de linguagem ("concentração", nunca "a causa é") e conferência
      pós-resposta estendida aos percentuais dos grupos.
- [x] `breakdowns` (campo irmão de `metrics`) na resposta, no OpenAPI e nas tabelas da tela AI Insights (visíveis
      também quando a IA degrada).
- [x] Execução real com o Ollama documentada, incluindo o achado de contexto truncado
      (`numCtx` 8192).

Etapa 2, só depois da Etapa 1 medida: categoria e mês, e um laço de investigação com limite
de iterações.

### Critérios de aceite

- [x] Workflow recebe filtros validados e consulta métricas reais.
- [x] Cálculos numéricos determinísticos; o LLM interpreta.
- [x] Saída validada com Zod **e** com evidências e limitações.
- [x] Conditional Edges e fallback testados.
- [x] LLM não executa SQL arbitrário nem altera dados.
- [x] Usuário executa e visualiza uma análise pelo sistema (tela `/ai-insights`, coberta por
      testes com a API simulada; a execução com o Ollama real é a verificação manual do MVP).

### Riscos

- Modelo local lento (~23 s por análise): escolher modelo compatível com o hardware.
- Alucinações: separar fatos consultados de inferências e recomendações.
- Saída inválida: validar com Zod e limitar tentativas.
- Acesso indevido ao banco: só ferramentas de leitura tipadas.
- Grafo complexo: começar pequeno e justificar cada ramificação.

> **Marco do MVP:** ao fim desta Sprint o usuário explora indicadores históricos e
> executa uma análise de entregas com IA, com evidências e fallback.

### Etapa 1 - Comparação, notas e tendência na Seller Intelligence (concluída)

A IA recebe só seis números do próprio vendedor e o prompt a proíbe de comparar. Plano completo,
com State, nós, regras, falhas, tela e testes, em
[`docs/langgraph/13-plano-seller-intelligence.md`](../langgraph/13-plano-seller-intelligence.md).

- [x] Regra pura `seller-insights` (comparação com os pares, distribuição das notas, nota por
      prazo e tendência por trimestre), calculada em código.
- [x] Porta `SellerInsightsRepository` (pares e pedidos do vendedor), testada em PostgreSQL real.
- [x] Nó `collect_seller_insights` entre a suficiência e a análise (não roda no caminho sem IA).
- [x] Prompt com regra de linguagem (associação, nunca causa) e conferência de percentuais
      também no grafo de vendedor.
- [x] `insights` (campo irmão de `metrics`) na resposta e no OpenAPI.
- [x] Gráficos na tela AI Insights (visíveis também quando a IA degrada).
- [x] Execução real com o Ollama documentada.

Etapa 2, só depois: texto dos comentários e laço de investigação.

## Sprint 06 - Seller Intelligence e histórico de análises

**Objetivo:** analisar vendedores e permitir consultar execuções anteriores.

### Tarefas

- [x] Workflow Seller Intelligence (novo grafo, mesmo padrão do de entregas).
- [x] Consultar volume de pedidos, itens, atrasos e avaliações por vendedor.
- [x] Regras de **amostra mínima** e limitações de interpretação.
- [x] Schema de relatório específico para vendedores.
- [x] Tabelas `ai_analyses` e `workflow_executions` (schema Drizzle + migration `0002`, `timestamptz`).
- [x] Persistir análises e execuções (decorator `recordAnalysis`; falha ao gravar não muda a resposta).
- [x] Endpoints para listar e abrir análises anteriores (`GET /api/ai/analyses`, `/:id`).
- [x] Interface do histórico: aba **Histórico** (status, duração, resumo, erro sanitizado e reabertura do relatório).
- [x] Documentar a associação avaliação-pedido-vendedor (pedido com vários vendedores), em [`docs/api`](../api/README.md#avaliação-pedido-e-vendedor).
- [x] Extrair o que era comum entre workflows: conferência de percentuais (`shared/unsupported-percentages`), gravação no histórico (`recordAnalysis`) e as views de relatório da tela. As consultas SQL ficaram separadas por decisão (portas distintas, ISP).
- [x] Testes unitários e de workflow.

### Critérios de aceite

- [x] Workflow executa com indicadores e período explícitos.
- [x] Amostras insuficientes sinalizadas; conclusões não extrapolam evidências.
- [x] Análises concluídas persistidas e recuperáveis por identificador.
- [x] Histórico mostra resultados e status corretamente.
- [x] Testes unitários e de workflow passam.

### Riscos

- Amostras pequenas: evitar ranking conclusivo e explicitar limitações.
- Avaliações em pedidos com vários vendedores: documentar a associação.
- Duplicação de lógica: compartilhar serviços e componentes.
- Crescimento do estado: manter schema e estado mínimos por workflow.

## Sprint 07 - Demand Intelligence, testes e finalização

**Objetivo:** terceiro workflow, validação ponta a ponta e repositório pronto para portfólio.

### Tarefas

> **Plano detalhado** (State, nós, regras, falhas, tela, testes e passos) em
> [`docs/langgraph/14-plano-demand-intelligence.md`](../langgraph/14-plano-demand-intelligence.md).

- [x] Comparação de volume histórico de pedidos entre dois períodos.
- [x] Filtros por categoria.
- [x] Ranking das categorias que mais ganharam e perderam volume, com a parcela da variação total
      que cada uma explica, e aviso de sazonalidade, duração e cobertura (tudo em código).
- [x] Validador de tom de previsão na resposta do modelo (RF-014).
- [x] Variação percentual calculada em código (nunca pelo LLM).
- [x] Interpretação pelo LLM com relatório estruturado, sem tom de previsão futura.
- [ ] Completar testes unitários, de integração, de API e de workflows.
- [x] Validar fallbacks, limites, logs e proteção de segredos (fallback em testes e em execuções reais; limites de período e de página; logs pino com correlation ID e degradação registrada; revisão de segredos).
- [x] Inspeção dos grafos (Studio): `langgraphjs dev` registra `delivery_analysis`, `seller_analysis` e `demand_analysis`; execuções reais nos capítulos 12, 13 e 14.
- [x] README final, diagrama arquitetural (Mermaid), screenshots (`docs/screenshots`), limitações e instruções de instalação.
- [x] OpenAPI (incluindo o histórico) e limitações documentadas.
- [x] Revisão do repositório: só `.env.example` versionado, nenhum `.env` no histórico, nenhum padrão de segredo e dataset ignorado.
- [ ] Teste de instalação limpa: banco, importação, API, frontend e uma análise (parcial: as 3 migrations
      aplicam do zero num banco vazio e uma análise real foi executada, gravada e reaberta; faltam um
      `npm ci` limpo e a reimportação completa do dataset, que não foram repetidos).

### Etapa 1 - Demand Intelligence (concluída)

Comparação de dois períodos explícitos, com ranking por categoria, sem previsão. Plano, desvios,
medições e a execução real em
[`docs/langgraph/14-plano-demand-intelligence.md`](../langgraph/14-plano-demand-intelligence.md).

- [x] Regras puras (`demand-variations`, `demand-periods`, sufficiência, contexto) e tipos.
- [x] `PostgresDemandInsightsRepository` testado em PostgreSQL real (~135 ms no histórico completo).
- [x] Grafo com Conditional Edges (insuficiente, categoria única, completo), caso de uso e rota
      `POST /api/ai/demand-analysis` (400, 404, 503, degradado), registrado no Studio.
- [x] Prompt e conferência pós-resposta (percentuais, categorias e tom de previsão).
- [x] OpenAPI com teste de contrato.
- [x] Aba Demand Intelligence na tela AI Insights (KPIs com variação, série, ganhos e perdas, mix).
- [x] Execução real com o Ollama documentada, incluindo degradação por laço de repetição.
- [x] Conferência visual da tela em 1280 e 390 px, nos dois temas (Playwright; dois ajustes feitos).
- [x] Validador de **quantidades** do texto do modelo (pedidos, itens e valores em reais).

### Critérios de aceite

- [x] Demand Intelligence compara períodos explícitos e mostra evidências.
- [x] Variações calculadas fora do LLM e não apresentadas como previsão.
- [x] Os três workflows possuem schemas e testes.
- [ ] Suíte automatizada passa em ambiente documentado.
- [ ] Instalação limpa funciona de ponta a ponta.
- [x] README, OpenAPI, diagrama e limitações documentados.
- [x] Repositório sem segredos ou dados indevidos.

### Riscos

- Escopo excedente: priorizar critérios obrigatórios antes de melhorias.
- Testes dependentes do LLM: usar mocks nos testes automatizados.
- Ambiente difícil de reproduzir: fixar versões e documentar comandos.
- Resultados inconsistentes: validar com dataset completo e casos de aceitação.

## Princípios técnicos (valem para todas as Sprints)

- Não implementar LangGraph antes de ter consultas analíticas confiáveis.
- Cálculos numéricos determinísticos ficam fora do LLM.
- Sem SQL arbitrário nem ferramentas de escrita para o modelo.
- Sem microsserviços, filas distribuídas ou cloud sem necessidade didática concreta.
- Um workflow por vez, começando por Delivery Intelligence.
- Dados Olist, dados sintéticos e inferências claramente identificados.

## Fora do escopo inicial

- Operação logística real ou integração com transportadoras.
- Processamento de pedidos em tempo real.
- Decisão operacional automatizada.
- Deploy obrigatório em cloud.
- Autenticação avançada, exportações e checkpoint nativo do LangGraph, salvo decisão
  posterior justificada.

## Sugestão de próximos passos (ordem de maior retorno)

As Sprints 01 a 03 estão concluídas. Sequência recomendada:

1. ~~Validar as telas da Sprint 04~~ (feito, com a página de categorias).
2. ~~Conditional Edges, verificação de suficiência e fallback no grafo de entregas.~~
3. ~~Tela AI Insights executando e exibindo a análise (fecha o MVP).~~
4. Persistir análises e execuções (`ai_analyses`, `workflow_executions`), abrindo a Sprint 06.
