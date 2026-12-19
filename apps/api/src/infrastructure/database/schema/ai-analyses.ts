import { index, jsonb, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

import { workflowExecutions } from './workflow-executions.js';

/**
 * O resultado de uma execução: o pedido (filtros e períodos) e o relatório completo devolvido pela
 * API (métricas, evidências calculadas em código e, se houve, a interpretação do modelo).
 *
 * Existe só quando a execução produziu relatório; execuções `failed` ficam apenas em
 * `workflow_executions`.
 */
export const aiAnalyses = pgTable(
  'ai_analyses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    executionId: uuid('execution_id')
      .notNull()
      .unique()
      .references(() => workflowExecutions.id, { onDelete: 'cascade' }),
    workflow: varchar('workflow', { length: 20 }).notNull(),
    request: jsonb('request').notNull(),
    result: jsonb('result').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('ai_analyses_workflow_idx').on(table.workflow)],
);
