# 07 - Workflows de IA (LangGraph)

[← Índice](README.md) · Anterior: [06](06-arquitetura.md) · Próximo: [08 - API e interface](08-api-e-interface.md)

Para o passo a passo didático de como construir um grafo, veja o [tutorial de LangGraph](../langgraph/README.md).

## 8. Workflows de IA

### 8.1 Workflow: Delivery Intelligence

**Objetivo:** investigar padrões históricos de atraso e produzir um diagnóstico baseado em consultas
agregadas.

| Nó                     | Responsabilidade                                                 | Saída principal                       |
| ---------------------- | ---------------------------------------------------------------- | ------------------------------------- |
| `validateInput`        | Validar período, filtros e parâmetros.                           | Entrada validada ou erro de domínio.  |
| `fetchDeliveryMetrics` | Consultar pedidos e datas necessárias.                           | Contagens, taxas e recortes.          |
| `checkDataSufficiency` | Verificar amostra e campos disponíveis.                          | Flag de suficiência e motivos.        |
| `analyzeDelayPatterns` | LLM interpreta métricas e padrões apresentados.                  | Hipóteses e explicações estruturadas. |
| `routeByRisk`          | Aplicar regras determinísticas de severidade/risco.              | Caminho de análise ou aviso.          |
| `generateReport`       | Montar relatório com evidências e limitações.                    | Relatório estruturado.                |
| `fallbackNode`         | Tratar indisponibilidade, saída inválida ou dados insuficientes. | Resposta segura e motivo.             |

### 8.2 Workflow: Seller Intelligence

- Receber `seller_id` opcional, período e critérios de análise.
- Consultar volume de pedidos, itens, valores, atrasos observados e avaliações relacionadas.
- Verificar tamanho da amostra e dados ausentes.
- Gerar interpretação estruturada, sem criar causalidade não comprovada.
- Produzir relatório com indicadores, ressalvas e oportunidades de investigação.

### 8.3 Workflow: Demand Intelligence

- Receber período atual e período de comparação, além de categoria opcional.
- Consultar volume histórico de pedidos/itens por período e categoria.
- **Calcular variações percentuais por código determinístico.**
- Solicitar ao LLM uma interpretação textual dos resultados já calculados.
- Informar explicitamente que análise histórica não equivale a previsão de demanda futura.

### 8.4 Estado compartilhado

O estado do grafo deve conter apenas os campos necessários ao workflow, com tipos validados.
Exemplo conceitual:

```ts
type AnalysisState = {
  requestId: string;
  workflow: 'delivery' | 'seller' | 'demand';
  filters: {
    startDate?: string;
    endDate?: string;
    sellerId?: string;
    category?: string;
  };
  metrics?: Record<string, unknown>;
  dataSufficient?: boolean;
  findings?: string[];
  report?: {
    summary: string;
    evidence: Array<{ metric: string; value: string }>;
    recommendations: string[];
    limitations: string[];
  };
  status: 'pending' | 'completed' | 'degraded' | 'failed';
  error?: { code: string; message: string };
};
```

> **Nota:** no PDF original, o campo `metrics` aparece como `metrics?: Record;`, sem os parâmetros de
> tipo, provavelmente por perda na geração do documento. Aqui foi completado como
> `Record<string, unknown>`; ajuste ao tipo real das métricas quando o estado for definido.

### 8.5 Regras para uso do LLM

- O LLM **interpreta** resultados já consultados; **cálculos numéricos oficiais devem ocorrer em código/SQL.**
- Não permitir que o modelo gere e execute SQL arbitrário.
- Ferramentas de consulta devem aceitar parâmetros tipados e listas permitidas de dimensões/filtros.
- Validar a saída com Zod; limitar tentativas de reparo.
- Se o modelo não estiver disponível, retornar métricas determinísticas e indicar que a interpretação
  por IA não foi concluída.
- Não afirmar causa de atraso, desempenho ou variação sem evidência no dataset.

### 8.6 Checkpoint e memória

Para a primeira versão, persistir a execução e o resultado da análise no banco da aplicação.
Checkpoint nativo do LangGraph/PostgreSQL pode ser adicionado quando houver necessidade de retomar
workflows interrompidos. Não confundir histórico de análises com memória conversacional.
