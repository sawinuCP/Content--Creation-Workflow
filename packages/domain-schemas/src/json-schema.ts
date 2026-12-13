export type JsonSchema = {
  $id?: string;
  type?: string | string[];
  required?: string[];
  properties?: Record<string, JsonSchema>;
  additionalProperties?: boolean | JsonSchema;
  const?: unknown;
  enum?: unknown[];
  items?: JsonSchema;
  minItems?: number;
};

export function validateJson(data: unknown, schema: JsonSchema, loc = "$"): string[] {
  const errors: string[] = [];
  const types = schema.type ? (Array.isArray(schema.type) ? schema.type : [schema.type]) : undefined;
  const actual = jsonType(data);
  if (types && !types.includes(actual)) {
    errors.push(`${loc}: expected ${types.join("|")}, got ${actual}`);
    return errors;
  }
  if (schema.const !== undefined && data !== schema.const) {
    errors.push(`${loc}: expected const ${String(schema.const)}`);
  }
  if (schema.enum && !schema.enum.includes(data)) {
    errors.push(`${loc}: value not in enum`);
  }
  if (actual === "object" && data && typeof data === "object" && !Array.isArray(data)) {
    const rec = data as Record<string, unknown>;
    for (const key of schema.required ?? []) {
      if (!(key in rec)) errors.push(`${loc}: missing ${key}`);
    }
    for (const [key, value] of Object.entries(rec)) {
      const child = schema.properties?.[key];
      if (child) errors.push(...validateJson(value, child, `${loc}.${key}`));
      else if (schema.additionalProperties === false) errors.push(`${loc}: unexpected ${key}`);
    }
  }
  if (actual === "array" && Array.isArray(data) && schema.items) {
    if (schema.minItems !== undefined && data.length < schema.minItems) {
      errors.push(`${loc}: expected at least ${schema.minItems} items`);
    }
    data.forEach((item, i) => errors.push(...validateJson(item, schema.items!, `${loc}[${i}]`)));
  }
  return errors;
}

function jsonType(data: unknown): string {
  if (data === null) return "null";
  if (Array.isArray(data)) return "array";
  return typeof data;
}
