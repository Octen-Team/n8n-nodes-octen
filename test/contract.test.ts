import { describe, expect, it } from 'vitest';
import openapi from '../testdata/openapi.json';
import { OPERATIONS } from '../nodes/Octen/operations';

// Every option must name a real request field, and its choices and bounds must match the public spec.
interface Schema {
	$ref?: string;
	type?: string;
	properties?: Record<string, Schema>;
	allOf?: Schema[];
	anyOf?: Schema[];
	oneOf?: Schema[];
	items?: Schema;
	enum?: unknown[];
	minimum?: number;
	maximum?: number;
}
interface Spec {
	paths: Record<
		string,
		{ post?: { requestBody: { content: Record<string, { schema: Schema }> } } }
	>;
}
const spec = openapi as unknown as Spec;

function resolve(schema: Schema): Schema {
	let current = schema;
	while (current && current.$ref) {
		current = current.$ref
			.replace(/^#\//, '')
			.split('/')
			.reduce<unknown>((node, key) => (node as Record<string, unknown>)[key], spec) as Schema;
	}
	return current;
}

function properties(schema: Schema): Record<string, Schema> {
	const s = resolve(schema);
	const merged: Record<string, Schema> = { ...(s.properties ?? {}) };
	for (const part of [...(s.allOf ?? []), ...(s.anyOf ?? []), ...(s.oneOf ?? [])])
		Object.assign(merged, properties(part));
	return merged;
}

function fieldAt(endpoint: string, path: string[]): Schema | undefined {
	let schema: Schema | undefined =
		spec.paths[endpoint].post?.requestBody.content['application/json'].schema;
	for (const key of path) {
		if (!schema) return undefined;
		schema = properties(schema)[key];
	}
	return schema ? resolve(schema) : undefined;
}

// Broad Search takes user_location in search_options (checked against the live API on 2026-12-17), but the
// public spec does not list it yet. Remove these entries once it does; the test below goes red then.
const NOT_IN_SPEC: Record<string, string[]> = {
	'/broad-search': ['city', 'region', 'country', 'timezone'].map(
		(f) => `search_options.user_location.${f}`,
	),
};

describe('fields the spec does not list yet', () => {
	it.each(
		Object.entries(NOT_IN_SPEC).flatMap(([endpoint, paths]) => paths.map((p) => [endpoint, p])),
	)('%s %s is still missing from the spec', (endpoint, path) => {
		expect(fieldAt(endpoint, path.split('.'))).toBeUndefined();
	});
});

describe.each(OPERATIONS.map((o) => [o.value, o] as const))('%s', (_name, operation) => {
	it('calls an endpoint the spec has', () => {
		expect(spec.paths[operation.endpoint]?.post).toBeDefined();
	});

	it('has no two options with the same name', () => {
		const names = operation.options.map((o) => o.name);
		expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
	});

	it.each(operation.options.map((o) => [o.name, o] as const))(
		'option %s matches the spec',
		(_n, option) => {
			if (NOT_IN_SPEC[operation.endpoint]?.includes(option.path.join('.'))) return;
			const field = fieldAt(operation.endpoint, option.path);
			expect(field, option.path.join('.')).toBeDefined();
			if (option.togglesObject) {
				expect(properties(field!)).toBeTypeOf('object');
				return;
			}
			const scalar = field!.type === 'array' ? resolve(field!.items) : field!;
			if (option.options) {
				const allowed = scalar.enum as string[];
				for (const choice of option.options.filter((c) => c.value !== ''))
					expect(allowed).toContain(choice.value);
			}
			if (option.min !== undefined) expect(option.min).toBe(field!.minimum);
			if (option.max !== undefined) expect(option.max).toBe(field!.maximum);
			if (option.implies)
				expect(resolve(fieldAt(operation.endpoint, option.implies.path)!).enum).toContain(
					option.implies.value,
				);
		},
	);
});
