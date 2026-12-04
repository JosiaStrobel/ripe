import { format_date, parse_date, type Day } from './parser/date';
import { add_duration, format_duration, parse_duration } from './parser/duration';
import { free_links, parse_fields, remove_field, set_field } from './parser/fields';
import { format_schedule, parse_schedule } from './parser/schedule';
import {
	FIELD,
	field_map,
	KIND_FIELDS,
	parse_todo,
	type TodoError,
	type TodoKind,
	type TodoTiming,
} from './parser/todo';

/**
 * Editable form of a task, as used by the input dialog. Values are kept as text,
 * so the dialog can show exactly what was typed; validation reuses the parser.
 */
export interface TaskDraft {
	title: string;
	kind: TodoKind;
	values: Partial<Record<DraftField, string>>;
	importance: number;
	/** Color level 1 … 4 the task starts with. */
	start_level: number;
}

/** Timing fields the dialog edits. */
export type DraftField =
	| 'every'
	| 'tolerance'
	| 'last_done'
	| 'schedule'
	| 'lead'
	| 'buffer'
	| 'due'
	| 'created'
	| 'critical_after';

/** Dialog fields per kind, in display order. */
export const KIND_DRAFT_FIELDS: Readonly<Record<TodoKind, readonly DraftField[]>> = {
	interval: ['every', 'tolerance', 'last_done'],
	calendar: ['schedule', 'lead', 'last_done'],
	deadline: ['due', 'lead', 'buffer'],
	aging: ['critical_after', 'created'],
	none: [],
};

/** Order of the kinds in the dialog. */
export const KINDS: readonly TodoKind[] = ['aging', 'deadline', 'interval', 'calendar', 'none'];

const MANAGED_FIELDS: readonly DraftField[] = [
	'every',
	'tolerance',
	'schedule',
	'due',
	'lead',
	'buffer',
	'created',
	'critical_after',
	'last_done',
];

/** Draft field for a stored field key (e.g. "last-done" → "last_done"). */
export function draft_field_for_key(key: string | undefined): DraftField | undefined {
	return MANAGED_FIELDS.find((name) => FIELD[name] === key);
}

const TASK_PREFIX =/^(\s*[-*+]\s+\[.\])\s?(.*)$/;
const NEW_TASK_PREFIX = '- [ ]';

/** Empty draft for a new task. */
export function empty_draft(kind: TodoKind, today: Day, importance: number): TaskDraft {
	const values: TaskDraft['values'] = kind === 'aging' ? { created: format_date(today) } : {};
	return { title: '', kind, values, importance, start_level: 1 };
}

/** Kind of a line from its fields, also for invalid lines (first match wins). */
function detect_kind(fields: Map<string, string>): TodoKind {
	return KIND_FIELDS.find(([, key]) => fields.has(key))?.[0] ?? 'none';
}

/** Draft for editing an existing task line. */
export function draft_from_line(line: string, default_importance: number): TaskDraft | null {
	const todo = parse_todo(line, { default_importance });
	if (!todo) return null;
	const fields = field_map(line);
	const values: TaskDraft['values'] = {};
	for (const name of MANAGED_FIELDS) {
		const value = fields.get(FIELD[name]);
		if (value !== undefined) values[name] = value;
	}
	return {
		title: todo.title,
		kind: detect_kind(fields),
		values,
		importance: todo.importance,
		start_level: todo.start_level,
	};
}

/** Replace the title text of a task line; fields and wiki links stay, in their order. */
function replace_title(line: string, title: string): string {
	const match = TASK_PREFIX.exec(line);
	if (!match) return line;
	const rest = match[2] ?? '';
	const kept = [
		...parse_fields(rest).map((f) => ({ start: f.start, text: rest.slice(f.start, f.end) })),
		...free_links(rest),
	].sort((a, b) => a.start - b.start);
	return [match[1], title.trim(), ...kept.map((k) => k.text)].filter((s) => s).join(' ');
}

/** Set or remove a field. */
function put_field(line: string, key: string, value: string | undefined): string {
	return value ? set_field(line, key, value) : remove_field(line, key);
}

/** Stored form of a draft value: calendar rules in canonical English, others as typed. */
function stored_value(name: DraftField, value: string | undefined): string | undefined {
	if (name !== 'schedule' || !value) return value;
	const schedule = parse_schedule(value);
	return schedule ? format_schedule(schedule) : value;
}

/**
 * Apply a draft to a line (or create a new line with `line` = null).
 * Only title, timing fields of all kinds and importance are touched; fields of
 * other kinds are removed, everything else (note link, log, unknown fields) stays.
 */
export function apply_draft(line: string | null, draft: TaskDraft, default_importance: number): string {
	let result = replace_title(line ?? NEW_TASK_PREFIX, draft.title);
	const own = KIND_DRAFT_FIELDS[draft.kind];
	for (const name of MANAGED_FIELDS) {
		const value = own.includes(name) ? draft.values[name]?.trim() : undefined;
		result = put_field(result, FIELD[name], stored_value(name, value));
	}
	const had_importance = field_map(result).has(FIELD.importance);
	if (had_importance || draft.importance !== default_importance) {
		result = set_field(result, FIELD.importance, String(draft.importance));
	}
	// Level 1 is the fixed default, so the field is only written for higher levels.
	result = put_field(result, FIELD.start_level, draft.start_level > 1 ? String(draft.start_level) : undefined);
	return result;
}

/** Problems of a draft: parser errors of the resulting line, plus a missing title. */
export function validate_draft(draft: TaskDraft, default_importance: number): TodoError[] {
	const errors: TodoError[] = draft.title.trim() ? [] : [{ code: 'missing_field', field: 'title' }];
	const todo = parse_todo(apply_draft(null, draft, default_importance), { default_importance });
	return [...errors, ...(todo?.errors ?? [])];
}

/** Timing the draft would produce; { kind: 'none' } if incomplete or invalid. */
export function draft_timing(draft: TaskDraft, default_importance: number): TodoTiming {
	const todo = parse_todo(apply_draft(null, draft, default_importance), { default_importance });
	return todo?.timing ?? { kind: 'none' };
}

/**
 * Duration from a date to the due date ("3w" or "12d"); null if invalid or after the due
 * date. Used to enter lead time ("visible from") and buffer ("red from") as dates.
 */
export function duration_before(due_text: string, from_text: string): string | null {
	const due = parse_date(due_text);
	const from = parse_date(from_text);
	if (due === null || from === null || from > due) return null;
	const days = due - from;
	return days > 0 && days % 7 === 0
		? format_duration({ amount: days / 7, unit: 'w' })
		: format_duration({ amount: days, unit: 'd' });
}

/** Date that lies a duration before the due date; null if either is invalid. */
export function date_before(due_text: string, duration_text: string): string | null {
	const due = parse_date(due_text);
	const duration = parse_duration(duration_text);
	if (due === null || !duration) return null;
	return format_date(add_duration(due, duration, -1));
}

/** Half of a duration, rounded up to whole days (weeks if even); suggested tolerance. */
export function half_duration(text: string): string | null {
	const duration = parse_duration(text);
	if (!duration || duration.amount === 0) return null;
	const days = duration.amount * { d: 1, w: 7, m: 30 }[duration.unit];
	const half = Math.ceil(days / 2);
	return half % 7 === 0
		? format_duration({ amount: half / 7, unit: 'w' })
		: format_duration({ amount: half, unit: 'd' });
}
