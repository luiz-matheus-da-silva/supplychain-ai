import path from 'node:path';

import { env } from '../../../config/env.js';

/**
 * Resolve a pasta com os CSVs do Olist.
 *
 * Os scripts rodam com `cwd` em `apps/api`, por isso subimos dois níveis
 * até a raiz do monorepo. Se `DATASET_PATH` já for absoluto, `path.resolve`
 * o usa diretamente.
 */
export function resolveDatasetPath(): string {
  return path.resolve(process.cwd(), '../../', env.DATASET_PATH);
}
