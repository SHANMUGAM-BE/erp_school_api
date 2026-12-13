import type { Schema } from "joi";

export const routeSchema = (schema: unknown): Schema => schema as Schema;
