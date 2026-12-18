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

| Sprint | Tema                                        | Estado                       |
| ------ | ------------------------------------------- | ---------------------------- |
| 01     | Fundação e infraestrutura                   | Quase pronta (falta CI)      |
| 02     | Engenharia e ingestão de dados              | Em grande parte pronta       |
| 03     | Backend e inteligência analítica            | Parcial                      |
| 04     | Frontend e dashboard operacional            | Parcial (validar)            |
| 05     | Delivery Intelligence (MVP)                 | Em andamento (núcleo pronto) |
| 06     | Seller Intelligence e histórico de análises | Não iniciada                 |
| 07     | Demand Intelligence, testes e finalização   | Não iniciada                 |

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
- [x] PostgreSQL por Docker Compose (`docker-compose.yml` existe).
  - [ ] Conferir se o volume persistente está declarado.
- [x] Drizzle ORM, conexão e migrations iniciais (`0000` e `0001`).
- [x] `.env.example` na raiz.
  - [ ] Conferir que `.gitignore` cobre `.env` e que nenhum segredo foi versionado.
- [x] Vitest configurado (API e web).
- [ ] Pipeline de CI com GitHub Actions (não existe pasta `.github`).
  - [ ] Job de install + lint + typecheck.
  - [ ] Job de testes (`npm test`).
  - [ ] Job de build da API e do web.
- [x] Ollama instalado e conversando com um modelo local (`qwen2.5vl:7b`).

### Critérios de aceite

- [x] API, frontend e PostgreSQL iniciam localmente.
- [x] Conexão com o banco e migrations funcionam.
- [ ] Testes iniciais e verificações de CI passam (falta o CI).
- [ ] Segredos não são versionados (auditar).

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
  - [ ] (parcial) Confirmar se existem tabelas de **staging** separadas. O schema atual
        tem só as tabelas finais (`orders`, `customers`, `products`, etc.).
- [x] Entidades relacionais da aplicação (orders, order_items, customers, sellers,
      products, payments, reviews, geolocation, category_translation).
- [x] Idempotência da importação (`onConflictDoNothing` em `batch-insert.ts`).
  - [ ] Teste automatizado provando que reexecutar não duplica.
- [x] Histórico de importação (`dataset_imports`).
  - [ ] Conferir se contagens e erros por arquivo são persistidos.
- [x] Chaves, constraints e índices (20 índices nos schemas).
  - [ ] Tratamento e contagem de registros órfãos.
- [ ] Documentar origem dos dados e o procedimento de carga (README dedicado).

### Critérios de aceite

- [x] Arquivos obrigatórios reconhecidos; inválidos geram erro claro.
- [x] Dados importados preservando relacionamentos.
- [ ] Reexecutar a importação não duplica registros (falta teste).
- [ ] Inconsistências contabilizadas e histórico persistido (conferir).
- [ ] Origem dos dados e procedimento documentados.

### Riscos

- CSV inconsistente: validar antes de transformar e registrar rejeições.
- Duplicidade em relacionamentos: chaves e constraints adequadas.
- Multiplicação de pedidos em JOINs: agregar por entidade.
- Volume de geolocalização: priorizar conforme o uso analítico.

## Sprint 03 - Backend e inteligência analítica

**Objetivo:** servir os dados por API e ter métricas determinísticas para a UI e a IA.

### Tarefas

- [x] Repositórios e serviços de consulta com Drizzle (camada `application`/`infrastructure`).
- [x] Endpoints:
  - [x] `GET /api/dashboard/summary`
  - [x] `GET /api/deliveries/metrics`
  - [x] `GET /api/orders` e `GET /api/orders/:id`
  - [x] `GET /api/products`
  - [x] `GET /api/sellers`
- [ ] Filtros, paginação e ordenação (conferir e validar cada rota).
- [x] Entradas validadas com Zod (as rotas de IA e de consulta usam schemas).
  - [ ] Padronizar formato de respostas e de erros em todas as rotas.
- [ ] Cálculos oficiais documentados e testados:
  - [x] Taxa de atraso e entregas no prazo (`lateDeliveryRate`, `onTimeDeliveryRate`).
  - [ ] Tempo de entrega.
  - [ ] Receita de itens e valor de frete.
  - [ ] Nota média de avaliações.
- [x] Health check (`/health`) e logs (`logger: true` do Fastify).
  - [ ] Logs estruturados com **correlation ID** por requisição.
- [ ] Contratos HTTP documentados com OpenAPI/Swagger (não há plugin instalado).
- [ ] Testes de integração das rotas de consulta (hoje só a rota de IA tem teste).
- [ ] Testes de métricas com cenários controlados (evitar erro de JOIN).
- [ ] Erros não expõem stack trace ao usuário (revisar o error handler).

### Critérios de aceite

- [ ] Endpoints principais retornam dados corretos do PostgreSQL.
- [ ] Filtros, paginação e ordenação validados.
- [ ] Métricas seguem definições explícitas e possuem testes.
- [ ] SQL parametrizado e sem stack trace para o usuário.
- [ ] OpenAPI atualizado e testes de integração passando.

### Riscos

- Métricas incorretas por JOINs: validar com cenários controlados.
- Consultas lentas: medir e indexar colunas de filtro.
- Acoplamento HTTP/banco: manter rotas, serviços e repositórios separados.
- Divergência de contratos: compartilhar schemas quando fizer sentido.

## Sprint 04 - Frontend e dashboard operacional

**Objetivo:** interface para explorar dados históricos e acompanhar indicadores.

### Tarefas

- [x] Layout principal, navegação e componentes reutilizáveis (`app-layout`, shadcn/ui).
- [ ] Dashboard com KPIs e gráficos essenciais (pasta `features/dashboard` existe; validar).
- [ ] Filtro de período integrado aos endpoints analíticos.
- [ ] Listagem e detalhe de pedidos (`features/orders`; validar).
- [ ] Páginas de produtos, categorias e vendedores (`features/products`, `features/sellers`).
  - [ ] Página de categorias.
- [ ] Visão de entregas e atrasos (`features/deliveries`; validar).
- [ ] Estados de loading, vazio, erro e sucesso em todas as telas.
- [ ] Responsividade e identificação clara de "dados históricos".
- [ ] Testes dos componentes e hooks principais.

### Critérios de aceite

- [ ] Dashboard consome dados reais da API e respeita os filtros.
- [ ] Pedidos, produtos, vendedores e entregas podem ser explorados.
- [ ] Tabelas com paginação quando aplicável.
- [ ] Estados loading/empty/error/success tratados.
- [ ] Interface responsiva e marcada como histórica.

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
- [ ] Nó de **validação** do pedido de análise (filtros) dentro do grafo.
- [ ] Nó de **verificação de suficiência** dos dados.
- [ ] **Conditional Edges** (ex.: dados insuficientes → relatório sem LLM).
- [ ] Ferramentas de leitura controlada do PostgreSQL, tipadas, sem SQL livre.
- [ ] Evidências e limitações no relatório (campos no schema de saída).
- [ ] **Fallback** para LLM indisponível, saída inválida e dados insuficientes.
  - [ ] Limite de tentativas na saída inválida.
- [ ] Validar números do texto contra as métricas (pós-resposta).
- [ ] Persistir resultados da análise.
- [ ] Área **AI Insights** no frontend executando e exibindo a análise (hoje está
      desabilitada, com cadeado).
- [ ] Testes de Conditional Edges e dos cenários de fallback.

### Critérios de aceite

- [x] Workflow recebe filtros validados e consulta métricas reais.
- [x] Cálculos numéricos determinísticos; o LLM interpreta.
- [ ] Saída validada com Zod **e** com evidências e limitações.
- [ ] Conditional Edges e fallback testados.
- [x] LLM não executa SQL arbitrário nem altera dados.
- [ ] Usuário executa e visualiza uma análise pelo sistema (precisa da tela).

### Riscos

- Modelo local lento (~23 s por análise): escolher modelo compatível com o hardware.
- Alucinações: separar fatos consultados de inferências e recomendações.
- Saída inválida: validar com Zod e limitar tentativas.
- Acesso indevido ao banco: só ferramentas de leitura tipadas.
- Grafo complexo: começar pequeno e justificar cada ramificação.

> **Marco do MVP:** ao fim desta Sprint o usuário explora indicadores históricos e
> executa uma análise de entregas com IA, com evidências e fallback.

## Sprint 06 - Seller Intelligence e histórico de análises

**Objetivo:** analisar vendedores e permitir consultar execuções anteriores.

### Tarefas

- [ ] Workflow Seller Intelligence (novo grafo, mesmo padrão do de entregas).
- [ ] Consultar volume de pedidos, itens, atrasos e avaliações por vendedor.
- [ ] Regras de **amostra mínima** e limitações de interpretação.
- [ ] Schema de relatório específico para vendedores.
- [ ] Tabelas `ai_analyses` e `workflow_executions` (schema Drizzle + migration).
- [ ] Persistir análises e execuções.
- [ ] Endpoints para listar e abrir análises anteriores (`GET /api/ai/analyses`, `/:id`).
- [ ] Interface do histórico: status, duração, evidências e erros sanitizados.
- [ ] Documentar a associação avaliação-pedido-vendedor (pedido com vários vendedores).
- [ ] Extrair serviços de consulta comuns para evitar duplicação entre workflows.
- [ ] Testes unitários e de workflow.

### Critérios de aceite

- [ ] Workflow executa com indicadores e período explícitos.
- [ ] Amostras insuficientes sinalizadas; conclusões não extrapolam evidências.
- [ ] Análises concluídas persistidas e recuperáveis por identificador.
- [ ] Histórico mostra resultados e status corretamente.
- [ ] Testes unitários e de workflow passam.

### Riscos

- Amostras pequenas: evitar ranking conclusivo e explicitar limitações.
- Avaliações em pedidos com vários vendedores: documentar a associação.
- Duplicação de lógica: compartilhar serviços e componentes.
- Crescimento do estado: manter schema e estado mínimos por workflow.

## Sprint 07 - Demand Intelligence, testes e finalização

**Objetivo:** terceiro workflow, validação ponta a ponta e repositório pronto para portfólio.

### Tarefas

- [ ] Comparação de volume histórico de pedidos entre dois períodos.
- [ ] Filtros por categoria.
- [ ] Variação percentual calculada em código (nunca pelo LLM).
- [ ] Interpretação pelo LLM com relatório estruturado, sem tom de previsão futura.
- [ ] Completar testes unitários, de integração, de API e de workflows.
- [ ] Validar fallbacks, limites, logs e proteção de segredos.
- [ ] Inspeção dos grafos (Studio) e exemplos de execução registrados.
- [ ] README final, diagrama arquitetural, screenshots e instruções de instalação.
- [ ] OpenAPI e limitações documentadas.
- [ ] Revisão do repositório: sem segredos nem dados indevidos.
- [ ] Teste de instalação limpa: banco, importação, API, frontend e uma análise.

### Critérios de aceite

- [ ] Demand Intelligence compara períodos explícitos e mostra evidências.
- [ ] Variações calculadas fora do LLM e não apresentadas como previsão.
- [ ] Os três workflows possuem schemas e testes.
- [ ] Suíte automatizada passa em ambiente documentado.
- [ ] Instalação limpa funciona de ponta a ponta.
- [ ] README, OpenAPI, diagrama e limitações documentados.
- [ ] Repositório sem segredos ou dados indevidos.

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

1. **CI com GitHub Actions** (fecha a Sprint 01).
2. **Teste de idempotência da importação** e README do dataset (fecha a Sprint 02).
3. **Swagger, correlation ID e testes das rotas de consulta** (fecha a Sprint 03).
4. **Validar as telas** da Sprint 04 contra os critérios de aceite.
5. **Conditional Edges e fallback** no grafo de entregas, depois a tela AI Insights
   (fecha o MVP).
