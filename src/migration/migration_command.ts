import { type App, Notice } from 'obsidian';
import { t } from '../i18n';
import type { VaultFile } from '../vault_file';
import type { MigrationProblem, MigrationResult } from './english_fields';

/** A file to migrate and its pure migration function. */
export interface MigrationTarget {
	file: VaultFile;
	migrate: (content: string) => MigrationResult;
}

const MAX_PROBLEMS_SHOWN = 5;

/** Runs the one-time field name switch (docs/konzept.md 4.8) and reports the outcome. */
export class EnglishFieldsMigration {
	/** Create the command for the given files. */
	constructor(
		private readonly app: App,
		private readonly targets: () => readonly MigrationTarget[],
	) {}

	/** Migrate all files; writes only files with real changes. */
	async run(): Promise<void> {
		let changed = 0;
		const problems: { path: string; problem: MigrationProblem }[] = [];
		try {
			for (const target of this.targets()) {
				const file = target.file.file;
				if (!file) continue;
				const preview = target.migrate(await this.app.vault.read(file));
				for (const problem of preview.problems) problems.push({ path: file.path, problem });
				if (preview.changed_lines === 0) continue;
				await this.app.vault.process(file, (content) => {
					const result = target.migrate(content);
					changed += result.changed_lines;
					return result.content;
				});
			}
		} catch (error) {
			console.error('Ripe: switching field names failed', error);
			new Notice(t('notice.migrate_failed'));
			return;
		}
		this.report(changed, problems);
	}

	/** Notice with the number of changed lines and the skipped lines (stays open if any). */
	private report(changed: number, problems: readonly { path: string; problem: MigrationProblem }[]): void {
		if (problems.length > 0) console.warn('Ripe: lines skipped while switching field names', problems);
		const fragment = createFragment((f) => {
			f.createDiv({
				text: changed > 0 ? t('notice.migrate_done', { count: changed }) : t('notice.migrate_nothing'),
			});
			if (problems.length === 0) return;
			f.createDiv({ text: t('notice.migrate_skipped', { count: problems.length }) });
			for (const { path, problem } of problems.slice(0, MAX_PROBLEMS_SHOWN)) {
				f.createDiv({
					text: t('notice.migrate_problem', {
						path,
						line: problem.line_no + 1,
						reason: t(`migration.problem.${problem.code}`),
					}),
				});
			}
			if (problems.length > MAX_PROBLEMS_SHOWN) f.createDiv({ text: t('notice.migrate_more') });
		});
		new Notice(fragment, problems.length > 0 ? 0 : undefined);
	}
}
