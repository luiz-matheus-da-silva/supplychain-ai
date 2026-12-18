# 10 - Aceite, checklist e roadmap

[← Índice](README.md) · Anterior: [09](09-seguranca-testes-e-ambiente.md)

Reúne as seções **15** a **19** da especificação.

## 15. Critérios de aceite do produto

1. O ambiente local inicia seguindo apenas a documentação do repositório.
2. O dataset é importado com validação, relatório e prevenção de duplicidade.
3. As principais entidades e relacionamentos podem ser consultados pela API.
4. O dashboard apresenta indicadores com definições e filtros explícitos.
5. O usuário consegue navegar por pedidos, produtos, vendedores e entregas.
6. Os três workflows estão implementados ou, no mínimo, o primeiro está completo e os demais estão
   claramente documentados como evolução planejada.
7. O workflow de entrega consulta métricas reais do PostgreSQL e retorna relatório validado.
8. O fallback é testado com modelo indisponível e resposta inválida.
9. As análises são persistidas e recuperáveis pelo histórico.
10. A suíte de testes automatizados passa em ambiente documentado.
11. Swagger/OpenAPI e README permitem compreender e executar o sistema.
12. Nenhuma funcionalidade afirma possuir dados em tempo real, estoque histórico ou previsão não implementada.

## 16. Checklist final de entrega

Marque cada item conforme for concluído. O checklist está organizado para acompanhar a implementação
e revisar o repositório antes de publicar no portfólio.

### Planejamento e estrutura

- [ ] Escopo e requisitos revisados.
- [ ] Monorepo e workspaces configurados.
- [ ] TypeScript e padrões de código configurados.
- [ ] README inicial e `.env.example` criados.
- [ ] `.gitignore` configurado para segredos, dados e artefatos.

### Banco de dados e dataset

- [ ] PostgreSQL sobe pelo Docker Compose.
- [ ] Schema e migrations versionados.
- [ ] Arquivos Olist obtidos e origem/licença documentadas.
- [ ] Validação de CSV implementada.
- [ ] Importação para staging implementada.
- [ ] Transformação para tabelas da aplicação implementada.
- [ ] Importação idempotente testada.
- [ ] Chaves, constraints e índices revisados.
- [ ] Relatório de carga e tratamento de erros implementados.

### Backend e API

- [ ] Fastify configurado.
- [ ] Rotas organizadas por módulo.
- [ ] Validação de entrada com Zod.
- [ ] Repositórios e serviços separados.
- [ ] Paginação, filtros e ordenação implementados.
- [ ] Tratamento padronizado de erros implementado.
- [ ] Health check implementado.
- [ ] OpenAPI/Swagger publicado.
- [ ] Logs estruturados e correlation ID implementados.

### Frontend

- [ ] React, Vite e shadcn/ui configurados.
- [ ] Layout e navegação implementados.
- [ ] Dashboard com filtros e indicadores.
- [ ] Pedidos e detalhe do pedido implementados.
- [ ] Produtos e vendedores implementados.
- [ ] Visão de entregas implementada.
- [ ] Área AI Insights implementada.
- [ ] Estados loading, empty, error, success e degraded tratados.
- [ ] Interface responsiva e acessível revisada.

### IA e LangGraph

- [ ] Ollama instalado e modelo local testado.
- [ ] Cliente de LLM configurado por variável de ambiente.
- [ ] State e schemas Zod definidos.
- [ ] Delivery Intelligence implementado.
- [ ] Conditional Edges testadas.
- [ ] Fallback para LLM indisponível implementado.
- [ ] Fallback para saída inválida implementado.
- [ ] Tratamento de dados insuficientes implementado.
- [ ] Seller Intelligence implementado ou documentado como próxima etapa.
- [ ] Demand Intelligence implementado ou documentado como próxima etapa.
- [ ] Resultados estruturados e evidências persistidos.
- [ ] Execuções inspecionáveis no LangGraph Studio.

### Testes e segurança

- [ ] Testes unitários dos cálculos e nós.
- [ ] Testes de integração com PostgreSQL.
- [ ] Testes HTTP dos endpoints principais.
- [ ] Testes dos caminhos condicionais e fallback.
- [ ] Teste de idempotência da importação.
- [ ] Segredos não aparecem no Git nem nos logs.
- [ ] SQL parametrizado e ferramentas de IA limitadas.
- [ ] Limites de timeout, entrada e tentativas configurados.
- [ ] Dados Olist e sintéticos identificados corretamente.

### Publicação e portfólio

- [ ] README explica problema, solução, arquitetura e stack.
- [ ] Diagrama de arquitetura incluído.
- [ ] Como executar localmente documentado.
- [ ] Como obter e importar dataset documentado.
- [ ] Endpoints e exemplos de uso documentados.
- [ ] Limitações e decisões técnicas documentadas.
- [ ] Screenshots do dashboard incluídos.
- [ ] Exemplo de execução LangGraph incluído.
- [ ] Testes executados e resultado registrado.
- [ ] Repositório revisado sem arquivos secretos ou dados indevidos.

## 17. Roadmap recomendado

| Fase                      | Entregável                                               | Condição para avançar                                        |
| ------------------------- | -------------------------------------------------------- | ------------------------------------------------------------ |
| Fase 1: Fundação          | Monorepo, Docker, PostgreSQL, schema e importador Olist. | Dataset carregado, íntegro e importação repetível.           |
| Fase 2: Dados             | Repositórios, endpoints e métricas determinísticas.      | API retorna dados corretos e testes passam.                  |
| Fase 3: Interface         | Dashboard, pedidos, vendedores e entregas.               | Fluxos principais navegáveis.                                |
| Fase 4: Primeiro workflow | Delivery Intelligence com LangGraph + Ollama.            | Grafo usa métricas reais, saída validada e fallback testado. |
| Fase 5: Expansão IA       | Seller e Demand Intelligence.                            | Cada workflow tem schemas, evidências e testes.              |
| Fase 6: Finalização       | Observabilidade, documentação, screenshots e revisão.    | Checklist de entrega concluído.                              |

## 18. Decisões técnicas registradas

| Decisão      | Diretriz                                                        | Motivo                                              |
| ------------ | --------------------------------------------------------------- | --------------------------------------------------- |
| Monorepo     | npm workspaces.                                                 | Compartilhar schemas e simplificar execução.        |
| Backend      | Fastify + TypeScript.                                           | API leve e tipada.                                  |
| Banco        | PostgreSQL + Drizzle.                                           | Relacional, migrations e SQL controlável.           |
| IA local     | Ollama.                                                         | Evitar custo de inferência por API.                 |
| Orquestração | LangGraph; LangChain para integração com modelos e ferramentas. | Separar lógica de fluxo da chamada ao modelo.       |
| Dados        | Dataset Olist; sintéticos somente quando identificados.         | Evitar cadastro manual e preservar rastreabilidade. |
| Arquitetura  | Monólito modular.                                               | Complexidade proporcional ao projeto didático.      |

## 19. Referências técnicas

- Dataset Olist: <https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce>
- LangChain.js: <https://js.langchain.com/docs/>
- LangGraph para JavaScript: <https://docs.langchain.com/oss/javascript/langgraph/overview>
- Ollama: <https://ollama.com/>
- PostgreSQL: <https://www.postgresql.org/docs/>
- Drizzle ORM: <https://orm.drizzle.team/docs/overview>
- Fastify: <https://fastify.dev/docs/latest/>
- React: <https://react.dev/>
- shadcn/ui: <https://ui.shadcn.com/docs>
- Vitest: <https://vitest.dev/guide/>
- Docker Compose: <https://docs.docker.com/compose/>

As versões exatas das bibliotecas devem ser fixadas no `package-lock.json` durante a implementação.
Consultar a documentação oficial correspondente às versões instaladas, especialmente para APIs do
LangChain.js/LangGraph e integração com Ollama.
