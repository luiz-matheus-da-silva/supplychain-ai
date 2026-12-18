# 03 - Requisitos funcionais

[← Índice](README.md) · Anterior: [02](02-dados-e-importacao.md) · Próximo: [04 - Requisitos não funcionais](04-requisitos-nao-funcionais.md)

## 4. Requisitos funcionais

Os requisitos abaixo definem o comportamento esperado da primeira versão.

**Prioridade:** **Must** = obrigatório para a primeira versão · **Should** = importante, mas pode
entrar após o núcleo · **Could** = evolução opcional.

## Resumo por prioridade

| Prioridade | Requisitos                                       |
| ---------- | ------------------------------------------------ |
| Must       | RF-001 a RF-013, RF-015 a RF-020, RF-022, RF-023 |
| Should     | RF-014, RF-021, RF-024                           |
| Could      | RF-025                                           |

## Importação de dados

| ID     | Requisito                         | Prioridade | Descrição                                                                                  | Critério de aceitação                                                                                          |
| ------ | --------------------------------- | ---------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| RF-001 | Importar dataset Olist            | Must       | O sistema deve importar os arquivos CSV suportados para staging e tabelas de aplicação.    | Com arquivos válidos, a carga termina com resumo de registros lidos, inseridos, ignorados e rejeitados.        |
| RF-002 | Validar arquivos de entrada       | Must       | O importador deve verificar presença de arquivos, cabeçalhos, tipos e campos obrigatórios. | Arquivo ausente ou estrutura incompatível gera erro compreensível e não deixa a carga parcialmente confirmada. |
| RF-003 | Evitar duplicidade na importação  | Must       | O processo deve ser idempotente por dataset e versão de importação.                        | Reexecutar a mesma carga não duplica entidades nem relações.                                                   |
| RF-004 | Registrar histórico de importação | Must       | O sistema deve guardar início, fim, status, origem, versão e contagens da carga.           | Administrador consegue consultar o resultado da última importação.                                             |

## Consultas e indicadores

| ID     | Requisito                       | Prioridade | Descrição                                                                                                         | Critério de aceitação                                                               |
| ------ | ------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| RF-005 | Consultar dashboard             | Must       | A aplicação deve apresentar indicadores agregados de pedidos, receita, frete, atrasos e avaliações.               | Filtros de período aplicam-se aos indicadores e o período selecionado fica visível. |
| RF-006 | Filtrar dados por período       | Must       | O usuário deve filtrar indicadores e listagens por intervalo de datas.                                            | A API valida datas e retorna resultados consistentes para o intervalo informado.    |
| RF-007 | Consultar pedidos               | Must       | O usuário deve listar pedidos com paginação, ordenação e filtros por status e datas.                              | A listagem retorna campos essenciais e permite abrir o detalhe.                     |
| RF-008 | Consultar detalhe do pedido     | Must       | O detalhe deve apresentar datas, status, itens, vendedor, valores, pagamento e avaliação quando disponíveis.      | Relacionamentos ausentes são exibidos como indisponíveis, sem quebrar a página.     |
| RF-009 | Consultar produtos e categorias | Must       | O usuário deve listar produtos e consultar categoria e atributos disponíveis.                                     | Filtros e paginação funcionam e valores ausentes são tratados.                      |
| RF-010 | Consultar vendedores            | Must       | O usuário deve listar vendedores e consultar métricas agregadas associadas a seus pedidos.                        | Cada indicador informa o período e a regra de cálculo.                              |
| RF-011 | Consultar entregas e atrasos    | Must       | O sistema deve identificar pedidos entregues após a data estimada e pedidos ainda não entregues quando aplicável. | O cálculo distingue atraso observado de pedido sem data suficiente para conclusão.  |

## Análises com IA

| ID     | Requisito                         | Prioridade | Descrição                                                                                                              | Critério de aceitação                                                                                      |
| ------ | --------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| RF-012 | Analisar entregas com IA          | Must       | O usuário deve executar análise de padrões de atraso por período, região ou recorte permitido.                         | A análise apresenta filtros, métricas de suporte, conclusão e limitações.                                  |
| RF-013 | Analisar desempenho de vendedores | Must       | O workflow deve avaliar indicadores como volume de pedidos, atraso observado e avaliações disponíveis.                 | A análise explica a amostra e não classifica vendedor com base em amostra insuficiente.                    |
| RF-014 | Analisar demanda                  | Should     | O workflow deve comparar volume histórico de pedidos ou itens por período e categoria.                                 | O resultado apresenta período comparado e não afirma prever estoque ou demanda futura sem modelo validado. |
| RF-015 | Gerar saída estruturada           | Must       | A resposta de cada workflow deve seguir schema validado.                                                               | Saída inválida é rejeitada, corrigida por tentativa limitada ou direcionada ao fallback.                   |
| RF-016 | Exibir evidências da análise      | Must       | A resposta deve incluir métricas consultadas, período, filtros e observações que sustentem as conclusões.              | Não são aceitas recomendações numéricas sem dados de suporte.                                              |
| RF-017 | Persistir análises                | Must       | O sistema deve registrar entrada normalizada, workflow, status, resultado, timestamps e erro sanitizado quando houver. | Análise concluída pode ser consultada posteriormente.                                                      |
| RF-018 | Consultar histórico de análises   | Must       | O usuário deve listar e abrir execuções anteriores.                                                                    | O histórico permite identificar workflow, período, status e data de execução.                              |
| RF-019 | Tratar falha do LLM               | Must       | O workflow deve possuir fallback para indisponibilidade, timeout ou resposta inválida do modelo.                       | A falha não gera recomendação inventada e é registrada como execução degradada ou falha.                   |
| RF-020 | Tratar dados insuficientes        | Must       | O sistema deve interromper ou adaptar a análise quando não houver amostra suficiente.                                  | A resposta informa quais dados faltam e não apresenta conclusão categórica.                                |
| RF-021 | Visualizar execução de workflow   | Should     | O desenvolvedor deve conseguir inspecionar nós, transições, estado e falhas no ambiente de desenvolvimento.            | Os grafos são carregáveis no LangGraph Studio ou ferramenta compatível configurada.                        |

## Plataforma

| ID     | Requisito           | Prioridade | Descrição                                                               | Critério de aceitação                                                                       |
| ------ | ------------------- | ---------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| RF-022 | Documentar API      | Must       | A API deve expor documentação OpenAPI/Swagger.                          | Rotas, schemas, parâmetros, respostas e erros estão documentados.                           |
| RF-023 | Health check        | Must       | A API deve expor endpoint de saúde e verificar dependências essenciais. | O endpoint diferencia aplicação disponível de dependência indisponível.                     |
| RF-024 | Autenticar usuários | Should     | A aplicação deve permitir autenticação para rotas protegidas.           | Credenciais inválidas não permitem acesso; senhas nunca são armazenadas em texto puro.      |
| RF-025 | Exportar relatório  | Could      | O usuário poderá exportar uma análise em formato PDF ou CSV.            | Arquivo exportado contém período, filtros, indicadores e identificação de dados históricos. |
