
import { access } from 'node:fs/promises';
import path from 'node:path';

import { env } from '../../../config/env.js';
import { olistFiles } from '../manifest/olist-files.js';
import { readCsvHeaders } from '../csv/read-csv-headers.js';

interface DatasetValidationError {
    file: string;
    message: string;
}

interface DatasetValidationResult {
    valid: boolean;
    totalFiles: number;
    validFiles: number;
    errors: DatasetValidationError[];
}

export async function validateDataset(): Promise<DatasetValidationResult> {
    const datasetPath = path.resolve(
        process.cwd(),
        '../../',
        env.DATASET_PATH,
    );

    const errors: DatasetValidationError[] = [];

    let validFiles = 0;

    for (const dataset of Object.values(olistFiles)) {
        const filePath = path.join(datasetPath, dataset.fileName);

        try {
            await access(filePath);

            const headers = await readCsvHeaders(filePath);

            const missingColumns = dataset.requiredColumns.filter(
                (column) => !headers.includes(column),
            );

            if (missingColumns.length > 0) {
                errors.push({
                    file: dataset.fileName,
                    message: `Colunas ausentes: ${missingColumns.join(', ')}`,
                });

                continue;
            }

            validFiles++;
        } catch (error) {
            errors.push({
                file: dataset.fileName,
                message:
                    error instanceof Error
                        ? error.message
                        : 'Erro desconhecido ao validar arquivo.',
            });
        }
    }

    return {
        valid: errors.length === 0,
        totalFiles: Object.keys(olistFiles).length,
        validFiles,
        errors,
    };
}
