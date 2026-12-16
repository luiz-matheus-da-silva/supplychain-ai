
import { z } from 'zod';

export const requiredText = (field: string) =>
    z.string().trim().min(1, `${field} é obrigatório.`);

export const nullableText = () =>
    z.preprocess(
        (value) => {
            if (value === '' || value === undefined || value === null) {
                return null;
            }

            return value;
        },
        z.string().trim().nullable(),
    );

export const nullableInteger = () =>
    z.preprocess(
        (value) => {
            if (value === '' || value === undefined || value === null) {
                return null;
            }

            return Number(value);
        },
        z.number().int().nonnegative().nullable(),
    );


export const requiredInteger = (field: string, minimum = 0) =>
    z.preprocess(
        (value) =>
            value === '' || value === null || value === undefined
                ? Number.NaN
                : Number(value),
        z.number().int().min(minimum, `${field} inválido.`),
    );

export const requiredDecimal = (field: string) =>
    z.preprocess(
        (value) =>
            value === '' || value === null || value === undefined
                ? Number.NaN
                : Number(value),
        z.number().finite().nonnegative(`${field} não pode ser negativo.`),
    );

export const requiredDate = (field: string) =>
    z.string().trim().refine(
        (value) => value.length > 0 && !Number.isNaN(Date.parse(value)),
        `${field} deve conter uma data válida.`,
    );

export const nullableDate = (field: string) =>
    z.preprocess(
        (value) => {
            if (value === '' || value === undefined || value === null) {
                return null;
            }

            return value;
        },
        z.string().trim().refine(
            (value) => !Number.isNaN(Date.parse(value)),
            `${field} deve conter uma data válida.`,
        ).nullable(),
    );
