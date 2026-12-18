# 09 - Segurança, testes e ambiente

[← Índice](README.md) · Anterior: [08](08-api-e-interface.md) · Próximo: [10 - Aceite, checklist e roadmap](10-aceite-checklist-e-roadmap.md)

Reúne as seções **12** (segurança), **13** (testes) e **14** (ambiente) da especificação.

## 12. Segurança, privacidade e uso responsável

- Guardar segredos em `.env` local; incluir `.env.example` sem valores secretos.
- Adicionar `.env`, dumps, dados pessoais e arquivos grandes do dataset ao `.gitignore` conforme necessário.
- Usar consultas parametrizadas e validação de entrada.
- Aplicar _rate limit_ nas rotas de execução de IA caso expostas além do ambiente local.
- Limitar tamanho de entrada, quantidade de resultados e tempo de execução de ferramentas.
- Não permitir que o LLM acesse ferramentas de escrita nas tabelas Olist.
- Sanitizar logs e não registrar credenciais, tokens ou conteúdo sensível sem necessidade.
- Tratar o dataset conforme sua licença e seus termos de distribuição; verificar as condições antes de
  publicar os arquivos no repositório.
- Não utilizar dados anonimizados para tentar identificar clientes, vendedores ou pessoas.

## 13. Estratégia de testes

| Nível      | O que testar                                                 | Exemplos                                                          |
| ---------- | ------------------------------------------------------------ | ----------------------------------------------------------------- |
| Unitário   | Funções de domínio, cálculos, validadores, nós e roteadores. | Taxa de atraso; regra de amostra mínima; `routeByRisk`; fallback. |
| Integração | Repositórios, SQL, transações e importação.                  | Relacionamentos, idempotência, dados ausentes e constraints.      |
| API        | Contratos HTTP, validação, paginação e erros.                | `GET /orders`; filtros inválidos; análise sem parâmetros.         |
| Workflow   | Caminhos completos e condicionais.                           | Entrega com atraso; sem dados; LLM indisponível; saída inválida.  |
| Frontend   | Estados, filtros e fluxo de análise.                         | Loading, empty, error, success e degraded.                        |
| Aceitação  | Requisitos ponta a ponta.                                    | Subir ambiente limpo, importar dataset e concluir uma análise.    |

### 13.1 Casos mínimos obrigatórios

1. Importar dataset válido e verificar contagens.
2. Reexecutar importação sem duplicar registros.
3. Rejeitar arquivo ausente ou cabeçalho incompatível.
4. Calcular atraso apenas para pedidos com datas necessárias.
5. Não classificar pedido sem data de entrega como atraso concluído.
6. Retornar resultado vazio para filtro sem registros.
7. Executar grafo de entrega com amostra suficiente.
8. Executar fallback quando Ollama estiver indisponível.
9. Executar fallback quando saída do LLM não passar no schema.
10. Persistir análise concluída e recuperar pelo ID.
11. Garantir que o LLM não execute SQL arbitrário nem modifique dados.
12. Validar filtros, paginação e ordenação da API.

## 14. Requisitos de ambiente e execução

### 14.1 Serviços locais

| Serviço          | Execução                                  | Observação                                                             |
| ---------------- | ----------------------------------------- | ---------------------------------------------------------------------- |
| PostgreSQL       | Docker Compose                            | Volume persistente; usuário e senha por variáveis.                     |
| Ollama           | Instalado no host ou container compatível | Modelo local baixado pelo desenvolvedor; consumo de RAM/CPU/GPU varia. |
| API              | Node.js                                   | Executa migrations, API e workflows.                                   |
| Frontend         | Vite                                      | Servidor de desenvolvimento separado.                                  |
| LangGraph Studio | Comando/configuração do LangGraph         | Ferramenta de desenvolvimento e inspeção.                              |

### 14.2 Variáveis de ambiente esperadas

```dotenv
NODE_ENV=development
API_HOST=0.0.0.0
API_PORT=3000
DATABASE_URL=postgresql://user:password@localhost:5432/supplychain
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=
JWT_SECRET=
DATASET_PATH=./data/olist/raw
```

### 14.3 Critério de instalação limpa

Uma pessoa que clone o repositório deve conseguir seguir o README, configurar as variáveis, subir
PostgreSQL, executar migrations, colocar os arquivos do dataset no diretório documentado, importar os
dados, iniciar API e frontend e executar ao menos uma análise demonstrativa **sem precisar de
credenciais pagas**.
