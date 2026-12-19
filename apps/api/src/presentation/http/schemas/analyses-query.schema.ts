import { z } from 'zod';

import {
  ANALYSIS_WORKFLOWS,
  EXECUTION_STATUSES,
} from '../../../application/ai/history/analysis-history.types.js';

import { paginationShape } from './common.schema.js';

export const analysesQuerySchema = z.object({
  ...paginationShape,
  workflow: z.enum(ANALYSIS_WORKFLOWS).optional(),
  status: z.enum(EXECUTION_STATUSES).optional(),
});

export const analysisParamsSchema = z.object({ id: z.uuid() });
