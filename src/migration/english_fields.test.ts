import { describe, expect, it } from 'vitest';
import { migrate_shopping_content, migrate_todo_content } from './english_fields';

describe('migrate_todo_content', () => {
	it('renames all todo fields and keeps the rest of the line', () => {
		const before = [
			'# Todos',
			'- [ ] Blumen gießen [alle:: 6d] [toleranz:: 3d] [zuletzt:: 2026-11-12] [wichtig:: 2] [log:: [[Blumen (Log)]]]',
			'- [ ] Flug buchen [fällig:: 2026-12-01] [vorlauf:: 3w] [puffer:: 1w] [[Lissabon-Reise]] [startstufe:: 2]',
			'- [ ] Anna [erstellt:: 2026-11-16] [kritisch_nach:: 5d] [pausiert_bis:: 2026-12-10]',
			'- [x] Paket [faellig:: 2026-11-10] [Erledigt :: 2026-11-09]',
		].join('\n');
		const result = migrate_todo_content(before);
		expect(result.problems).toEqual([]);
		expect(result.changed_lines).toBe(4);
		expect(result.content.split('\n')).toEqual([
			'# Todos',
			'- [ ] Blumen gießen [every:: 6d] [tolerance:: 3d] [last-done:: 2026-11-12] [importance:: 2] [log:: [[Blumen (Log)]]]',
			'- [ ] Flug buchen [due:: 2026-12-01] [lead:: 3w] [buffer:: 1w] [[Lissabon-Reise]] [start-level:: 2]',
			'- [ ] Anna [created:: 2026-11-16] [critical-after:: 5d] [paused-until:: 2026-12-10]',
			'- [x] Paket [due:: 2026-11-10] [done :: 2026-11-09]',
		]);
	});

	it('converts schedule values to the English form', () => {
		const result = migrate_todo_content(
			'- [ ] Müll [jeden:: dienstag] [vorlauf:: 1d]\n- [ ] Miete [jeden::monatlich 1.]\n- [ ] Sport [schedule:: mo, do]',
		);
		expect(result.content).toBe(
			'- [ ] Müll [schedule:: tuesday] [lead:: 1d]\n- [ ] Miete [schedule::monthly 1]\n- [ ] Sport [schedule:: monday, thursday]',
		);
	});

	it('is idempotent and keeps CRLF line endings', () => {
		const once = migrate_todo_content('- [ ] A [wichtig:: 3]\r\n- [ ] B [jeden:: freitag]\r\n').content;
		expect(once).toBe('- [ ] A [importance:: 3]\r\n- [ ] B [schedule:: friday]\r\n');
		const twice = migrate_todo_content(once);
		expect(twice.content).toBe(once);
		expect(twice.changed_lines).toBe(0);
	});

	it('skips lines with old and new name or an unknown schedule', () => {
		const before = '- [ ] A [fällig:: 2026-12-01] [due:: 2026-12-02]\n- [ ] B [jeden:: irgendwann]\n- [ ] C [fällig:: 2026-12-01] [faellig:: 2026-12-01]';
		const result = migrate_todo_content(before);
		expect(result.content).toBe(before);
		expect(result.problems.map((p) => [p.line_no, p.code])).toEqual([
			[0, 'duplicate_key'],
			[1, 'unknown_schedule'],
			[2, 'duplicate_key'],
		]);
	});

	it('leaves frontmatter, code blocks and non-list text alone', () => {
		const before = '---\nwichtig: 1\n---\nText [wichtig:: 1]\n```\n- [ ] X [wichtig:: 1]\n```\n';
		const result = migrate_todo_content(before);
		expect(result.content).toBe(before);
		expect(result.changed_lines).toBe(0);
	});
});

describe('migrate_shopping_content', () => {
	it('renames the order key and bought counts only', () => {
		const before = '---\ntags: [x]\nreihenfolge: [Kühlregal, Obst]\n---\n## Kühlregal\n- Milch [gekauft:: 4]\n- [ ] Butter [wichtig:: 1]';
		const result = migrate_shopping_content(before);
		expect(result.changed_lines).toBe(2);
		expect(result.content).toBe(
			'---\ntags: [x]\ncategory-order: [Kühlregal, Obst]\n---\n## Kühlregal\n- Milch [bought:: 4]\n- [ ] Butter [wichtig:: 1]',
		);
	});

	it('reports old and new order key side by side', () => {
		const before = '---\nreihenfolge:\n  - A\ncategory-order: [B]\n---\n';
		const result = migrate_shopping_content(before);
		expect(result.content).toBe(before);
		expect(result.problems).toEqual([{ line_no: 1, code: 'duplicate_key', text: 'reihenfolge:' }]);
	});
});
