
import { Annotation } from '@langchain/langgraph';

import type {
    AnalyticsDateFilter,
    DeliveryMetrics,
} from '../../analytics/models/analytics.types.js';

export type DeliveryAnalysisStatus =
    | 'pending'
    | 'collecting_metrics'
    | 'metrics_collected'
    | 'failed';

export const DeliveryAnalysisState = Annotation.Root({
    // Dados recebidos para executar a análise.
    // O que o usuário solicitou?
    request: Annotation<AnalyticsDateFilter>(),

    // Indicadores calculados pelo repositório.
    // Quais dados o sistema calculou?
    metrics: Annotation<DeliveryMetrics | null>({
        value: (_, next) => next,
        default: () => null,
    }),

    // Controle da execução do workflow.
    // Em qual etapa estamos?
    status: Annotation<DeliveryAnalysisStatus>({
        value: (_, next) => next,
        default: () => 'pending',
    }),

    // Erro ocorrido durante o processamento.
    // Ocorreu algum problema?
    error: Annotation<string | null>({
        value: (_, next) => next,
        default: () => null,
    }),
});

export type DeliveryAnalysisStateType =
    typeof DeliveryAnalysisState.State;

// a principal responsabilidade do DeliveryAnalysisState:
// Armazenar e compartilhar os dados durante o workflow.

// O que acontece quando metrics começa com default: () => null? 
// O campo começa sem métricas. Começa como null e será preenchido por um nó posteriormente.

// O que faz value: (_, next) => next?,
// Substitui o valor anterior pelo novo. Esse reducer define uma atualização por substituição.

// O State já executa a análise com IA?
// Não, ele apenas define a estrutura dos dados compartilhados.