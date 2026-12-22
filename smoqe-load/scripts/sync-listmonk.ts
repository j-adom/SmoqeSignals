/**
 * Copies every subscribed address in Payload to the Listmonk list.
 *
 *   pnpm sync:listmonk --dry-run   # count only, changes nothing
 *   pnpm sync:listmonk
 *
 * Safe to re-run: addresses already on the list are left as they are, and
 * anyone who unsubscribed or was blocklisted in Listmonk is skipped, never
 * re-added. No welcome emails are sent.
 */
import 'dotenv/config';
import { getPayload } from 'payload';
import config from '../src/payload.config';
import { listmonkConfig, subscribeToList } from '../src/listmonk';

async function main() {
	const dryRun = process.argv.includes('--dry-run');
	const cfg = listmonkConfig();
	if (!cfg) {
		throw new Error('Set LISTMONK_URL, LISTMONK_USER, LISTMONK_PASS and LISTMONK_LIST_ID first.');
	}

	const payload = await getPayload({ config });
	const tally: Record<string, number> = {};
	let page = 1;
	let total = 0;

	for (;;) {
		const batch = await payload.find({
			collection: 'newsletterSubscribers',
			where: { status: { equals: 'subscribed' } },
			sort: 'createdAt',
			limit: 100,
			page
		});
		for (const subscriber of batch.docs) {
			total += 1;
			if (dryRun) continue;
			let outcome: string;
			try {
				outcome = await subscribeToList(cfg, {
					email: subscriber.email,
					source: subscriber.source,
					resubscribe: false
				});
			} catch (error) {
				outcome = 'failed';
				// Record id, not the address: keep emails out of logs.
				payload.logger.error(
					`Subscriber ${subscriber.id}: ${error instanceof Error ? error.message : 'unknown error'}`
				);
			}
			tally[outcome] = (tally[outcome] ?? 0) + 1;
		}
		if (!batch.hasNextPage) break;
		page += 1;
	}

	if (dryRun) {
		payload.logger.info(`Dry run: ${total} subscribed address(es) would be copied to list ${cfg.listId}.`);
	} else {
		const summary = Object.entries(tally)
			.map(([outcome, count]) => `${outcome}: ${count}`)
			.join(', ');
		payload.logger.info(`Checked ${total} address(es) against list ${cfg.listId}. ${summary || 'Nothing to do.'}`);
	}
	process.exit(tally.failed ? 1 : 0);
}

main().catch((error) => {
	console.error(error);
	process.exit(1);
});
