import { normalize_key, parse_fields } from '../parser/fields';
import { format_schedule, parse_schedule } from '../parser/schedule';

/**
 * One-time switch of field names from German to English (docs/konzept.md 4.8).
 * Pure functions; changes only the affected keys and `schedule` values, line by line.
 * Remove this module after the switch.
 */

/** Old key (normalized) → new key in todo lines. */
export const TODO_FIELD_MAP: Readonly<Record<string, string>> = {
	alle: 'every',
	jeden: 'schedule',
	toleranz: 'tolerance',
	zuletzt: 'last-done',
	fällig: 'due',
	faellig: 'due',
	vorlauf: 'lead',
	puffer: 'buffer',
	erstellt: 'created',
	kritisch_nach: 'critical-after',
	wichtig: 'importance',
	startstufe: 'start-level',
	pausiert_bis: 'paused-until',
	erledigt: 'done',
};

/** Old key → new key in shopping item lines. */
export const SHOPPING_FIELD_MAP: Readonly<Record<string, string>> = { gekauft: 'bought' };

/** Old frontmatter key → new key in the shopping file. */
export const SHOPPING_FRONTMATTER_MAP: Readonly<Record<string, string>> = {
	reihenfolge: 'category-order',
};

/** Keys whose value is a calendar rule, old and new (todo file only). */
export const TODO_SCHEDULE_KEYS: ReadonlySet<string> = new Set(['jeden', 'schedule']);

/** Why a line was skipped. */
export type ProblemCode = 'duplicate_key' | 'unknown_schedule';

/** A skipped line, 0-based line number. */
export interface MigrationProblem {
	line_no: number;
	code: ProblemCode;
	text: string;
}

/** Result for one file. */
export interface MigrationResult {
	content: string;
	changed_lines: number;
	problems: MigrationProblem[];
}

type LineResult = { line: string } | { problem: ProblemCode };

const LIST_ITEM = /^\s*[-*+]\s/;
const FENCE = /^\s*(```|~~~)/;
const FRONTMATTER_KEY = /^([^\s:#][^:]*?)(\s*):/;

/** Rename mapped inline fields in one line and normalize values of `schedule_keys`. */
export function migrate_field_line(
	line: string,
	map: Readonly<Record<string, string>>,
	schedule_keys: ReadonlySet<string> = new Set(),
): LineResult {
	const fields = parse_fields(line);
	const targets = fields.map((field) => {
		const key = normalize_key(field.key);
		return map[key] ?? key;
	});
	if (new Set(targets).size !== targets.length) return { problem: 'duplicate_key' };

	let result = line;
	for (const field of [...fields].reverse()) {
		const key = normalize_key(field.key);
		const new_key = map[key];
		let value: string | undefined;
		if (schedule_keys.has(key)) {
			const schedule = parse_schedule(field.value);
			if (!schedule) return { problem: 'unknown_schedule' };
			const formatted = format_schedule(schedule);
			if (formatted !== field.value) value = formatted;
		}
		if (new_key === undefined && value === undefined) continue;
		result = `${result.slice(0, field.start)}${replace_in_field(line.slice(field.start, field.end), field.key, new_key, field.value, value)}${result.slice(field.end)}`;
	}
	return { line: result };
}

/** Field text `[key:: value]` with key and/or value replaced, spacing kept. */
function replace_in_field(
	text: string,
	key: string,
	new_key: string | undefined,
	value: string,
	new_value: string | undefined,
): string {
	const key_at = text.indexOf(key);
	let result = new_key === undefined ? text : text.slice(0, key_at) + new_key + text.slice(key_at + key.length);
	if (new_value !== undefined) {
		const value_at = result.lastIndexOf(value);
		result = result.slice(0, value_at) + new_value + result.slice(value_at + value.length);
	}
	return result;
}

/** Line range of the frontmatter content (without fences), or null. */
function frontmatter_range(lines: readonly string[]): { start: number; end: number } | null {
	if (lines[0]?.trim() !== '---') return null;
	const end = lines.findIndex((line, i) => i > 0 && line.trim() === '---');
	return end === -1 ? null : { start: 1, end };
}

/** Rename top-level frontmatter keys; lines in `range` only. */
function migrate_frontmatter(
	lines: string[],
	range: { start: number; end: number },
	map: Readonly<Record<string, string>>,
	problems: MigrationProblem[],
): number {
	const present = new Set<string>();
	for (let i = range.start; i < range.end; i++) {
		const key = FRONTMATTER_KEY.exec(lines[i] ?? '')?.[1];
		if (key !== undefined) present.add(key);
	}
	let changed = 0;
	for (let i = range.start; i < range.end; i++) {
		const line = lines[i] ?? '';
		const match = FRONTMATTER_KEY.exec(line);
		const new_key = match?.[1] !== undefined ? map[match[1]] : undefined;
		if (!match || new_key === undefined) continue;
		if (present.has(new_key)) {
			problems.push({ line_no: i, code: 'duplicate_key', text: line });
			continue;
		}
		lines[i] = new_key + line.slice((match[1] ?? '').length);
		changed++;
	}
	return changed;
}

/** Migrate list item lines outside frontmatter and code blocks; optionally frontmatter keys. */
export function migrate_content(
	content: string,
	field_map: Readonly<Record<string, string>>,
	frontmatter_map: Readonly<Record<string, string>> = {},
	schedule_keys: ReadonlySet<string> = new Set(),
): MigrationResult {
	const lines = content.split('\n');
	const problems: MigrationProblem[] = [];
	const range = frontmatter_range(lines);
	let changed_lines = range ? migrate_frontmatter(lines, range, frontmatter_map, problems) : 0;
	let in_code = false;
	for (let i = range ? range.end + 1 : 0; i < lines.length; i++) {
		const line = lines[i] ?? '';
		if (FENCE.test(line)) in_code = !in_code;
		if (in_code || !LIST_ITEM.test(line)) continue;
		const result = migrate_field_line(line, field_map, schedule_keys);
		if ('problem' in result) {
			problems.push({ line_no: i, code: result.problem, text: line.replace(/\r$/, '') });
		} else if (result.line !== line) {
			lines[i] = result.line;
			changed_lines++;
		}
	}
	return { content: lines.join('\n'), changed_lines, problems };
}

/** Migrate a todo file. */
export function migrate_todo_content(content: string): MigrationResult {
	return migrate_content(content, TODO_FIELD_MAP, {}, TODO_SCHEDULE_KEYS);
}

/** Migrate a shopping file, including the frontmatter key of the category order. */
export function migrate_shopping_content(content: string): MigrationResult {
	return migrate_content(content, SHOPPING_FIELD_MAP, SHOPPING_FRONTMATTER_MAP);
}
