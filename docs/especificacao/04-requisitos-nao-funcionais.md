# 04 - Requisitos não funcionais

[← Índice](README.md) · Anterior: [03](03-requisitos-funcionais.md) · Próximo: [05 - Regras de negócio e métricas](05-regras-de-negocio-e-metricas.md)

## 5. Requisitos não funcionais

**Prioridade:** **Must** = obrigatório para a primeira versão · **Should** = importante, mas pode
entrar após o núcleo.

| ID      | Atributo                | Prioridade | Requisito                                                                                                                                                       |
| ------- | ----------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RNF-001 | Custo                   | Must       | A primeira versão deve funcionar sem APIs pagas ou serviços cloud obrigatórios.                                                                                 |
| RNF-002 | Execução local          | Must       | Banco, API e frontend devem ser executáveis localmente; dependências necessárias devem estar documentadas.                                                      |
| RNF-003 | Compatibilidade         | Must       | Código TypeScript deve usar versões LTS/suportadas de Node.js e dependências compatíveis entre si.                                                              |
| RNF-004 | Desempenho de consultas | Should     | Consultas paginadas comuns devem responder em até 2 segundos em ambiente local de referência, para filtros e índices adequados; medições devem ser registradas. |
| RNF-005 | Desempenho de IA        | Should     | Workflows devem ter timeout configurável e informar que o tempo depende do hardware e do modelo local.                                                          |
| RNF-006 | Confiabilidade          | Must       | Falhas de banco, LLM ou validação devem produzir erros controlados, sem expor stack traces ao usuário.                                                          |
| RNF-007 | Observabilidade         | Must       | A API deve produzir logs estruturados com correlation ID, workflow ID e duração, sem registrar segredos ou dados pessoais desnecessários.                       |
| RNF-008 | Segurança               | Must       | Segredos devem vir de variáveis de ambiente e nunca ser versionados.                                                                                            |
| RNF-009 | Segurança de dados      | Must       | Consultas SQL devem ser parametrizadas; entradas do usuário devem ser validadas.                                                                                |
| RNF-010 | Privacidade             | Must       | Dados Olist devem continuar tratados como anonimizados; não tentar identificar pessoas ou enriquecer dados para reidentificação.                                |
| RNF-011 | Controle de acesso      | Should     | Rotas administrativas e de importação devem exigir autenticação e autorização.                                                                                  |
| RNF-012 | Integridade             | Must       | Chaves primárias, estrangeiras, constraints e transações devem proteger consistência relacional.                                                                |
| RNF-013 | Manutenibilidade        | Must       | Frontend, API, acesso a dados e grafos devem possuir responsabilidades separadas.                                                                               |
| RNF-014 | Testabilidade           | Must       | Nós, roteadores, serviços e endpoints devem ser testáveis sem depender sempre do LLM real.                                                                      |
| RNF-015 | Reprodutibilidade       | Must       | Versões, comandos, variáveis e passos para carregar dados devem estar documentados.                                                                             |
| RNF-016 | Usabilidade             | Should     | Interface deve ser responsiva, apresentar estados de carregamento, vazio e erro, e usar componentes acessíveis.                                                 |
| RNF-017 | Acessibilidade          | Should     | Componentes interativos devem ter rótulos, foco visível e contraste adequado.                                                                                   |
| RNF-018 | Limites de IA           | Must       | LLM não pode executar SQL arbitrário nem alterar dados transacionais; consultas devem passar por ferramentas controladas.                                       |
| RNF-019 | Transparência           | Must       | Conclusões devem distinguir fatos consultados, inferências do modelo e recomendações.                                                                           |
| RNF-020 | Resiliência de workflow | Must       | Retentativas devem ser limitadas, com timeout e proteção contra loops excessivos.                                                                               |
