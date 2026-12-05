type Schema = {
  type?: string | string[];
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema | Schema[];
  enum?: unknown[];
  const?: unknown;
  anyOf?: Schema[];
  oneOf?: Schema[];
  allOf?: Schema[];
  $ref?: string;
  format?: string;
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  exclusiveMinimum?: number;
  maximum?: number;
  minItems?: number;
  maxItems?: number;
  $defs?: Record<string, Schema>;
  definitions?: Record<string, Schema>;
};

const FORMATS: Record<string, string> = {
  uri: 'https://example.org/mock',
  url: 'https://example.org/mock',
  email: 'mock@example.org',
  uuid: '00000000-0000-4000-8000-000000000000',
  'date-time': '2026-01-01T00:00:00.000Z',
  date: '2026-01-01',
};

/**
 * A value that satisfies a JSON schema, for the offline mock model: every agent gets output of the shape it asked
 * for, with text that says it is mock. Patterns and cross-field rules are not modelled.
 */
export function sampleFromSchema(root: Schema, name = 'value'): unknown {
  const defs = { ...root.definitions, ...root.$defs };
  const walk = (s: Schema, key: string, depth: number): unknown => {
    if (depth > 12) return null;
    if (s.$ref) {
      const ref = defs[s.$ref.split('/').pop()!];
      return ref ? walk(ref, key, depth + 1) : null;
    }
    if (s.const !== undefined) return s.const;
    if (s.enum?.length) return s.enum[0];
    const branch = (s.anyOf ?? s.oneOf)?.find((b) => b.type !== 'null');
    if (branch) return walk(branch, key, depth + 1);
    if (s.allOf?.length) return walk(Object.assign({}, ...s.allOf), key, depth + 1);
    const type = Array.isArray(s.type) ? s.type.find((t) => t !== 'null') : s.type;
    switch (type ?? (s.properties ? 'object' : 'string')) {
      case 'object':
        return Object.fromEntries(
          Object.entries(s.properties ?? {}).map(([k, v]) => [k, walk(v, k, depth + 1)]),
        );
      case 'array': {
        const item = Array.isArray(s.items) ? s.items[0] : s.items;
        const n = Math.min(Math.max(s.minItems ?? 1, 1), s.maxItems ?? 1);
        return item ? Array.from({ length: n }, () => walk(item, key, depth + 1)) : [];
      }
      case 'integer':
      case 'number': {
        const min = s.minimum ?? (s.exclusiveMinimum !== undefined ? s.exclusiveMinimum + 1 : 0);
        return Math.min(Math.ceil(min), s.maximum ?? Infinity);
      }
      case 'boolean':
        return false;
      case 'null':
        return null;
      default: {
        let text = (s.format && FORMATS[s.format]) ?? `Mock ${key} from the offline model`;
        if (s.minLength && text.length < s.minLength) text = text.padEnd(s.minLength, '.');
        return s.maxLength ? text.slice(0, s.maxLength) : text;
      }
    }
  };
  return walk(root, name, 0);
}

/**
 * The configured mock answer, unless it was written for another agent (shares no top-level key with the schema):
 * then one built from the schema. A partly matching answer passes through, so tests can still send malformed output.
 */
export function mockAnswer(configured: string, schema?: Schema): string {
  const keys = Object.keys(schema?.properties ?? {});
  if (!keys.length) return configured;
  try {
    const parsed: unknown = JSON.parse(configured);
    if (parsed && typeof parsed === 'object' && keys.some((k) => k in parsed)) return configured;
  } catch {
    // not JSON: fall through to a schema-shaped answer
  }
  return JSON.stringify(sampleFromSchema(schema!));
}
