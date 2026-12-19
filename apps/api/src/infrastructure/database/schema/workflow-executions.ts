import { index, integer, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

/**
 * Uma linha por execução de um workflow de IA (entregas, vendedor ou demanda).
 *
 * `status`: completed, degraded (o modelo falhou, os números valem), insufficient_data (a amostra
 * não bastou, o modelo nem foi chamado) ou failed (erro inesperado).
 * `error_message` é SEMPRE uma mensagem controlada, segura para exibir: o detalhe técnico (stack,
 * erro do Ollama) vai só para o log.
 */
export const workflowExecutions = pgTable(
  'workflow_executions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workflow: varchar('workflow', { length: 20 }).notNull(),
    status: varchar('status', { length: 20 }).notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    finishedAt: timestamp('finished_at', { withTimezone: true }).notNull(),
    durationMs: integer('duration_ms').notNull(),
    model: varchar('model', { length: 100 }),
    errorMessage: text('error_message'),
  },
  (table) => [
    index('workflow_executions_workflow_idx').on(table.workflow),
    index('workflow_executions_status_idx').on(table.status),
    index('workflow_executions_started_at_idx').on(table.startedAt),
  ],
);
