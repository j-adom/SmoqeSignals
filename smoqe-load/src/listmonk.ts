// Keeps the Listmonk mailing list in step with the newsletterSubscribers
// collection. Payload stays the place signups land; Listmonk is what sends.
//
// Everything here is optional: with no LISTMONK_* settings the sync is off and
// signups behave exactly as before.

const REQUEST_TIMEOUT_MS = 8000;

export interface ListmonkConfig {
	base: string;
	headers: Record<string, string>;
	listId: number;
	/** Transactional template sent to brand-new subscribers. Optional. */
	welcomeTemplateId?: number;
}

function positiveInt(value: string | undefined): number | undefined {
	const n = Number(value?.trim());
	return Number.isInteger(n) && n > 0 ? n : undefined;
}

/** Returns null when the sync is not configured. */
export function listmonkConfig(env: NodeJS.ProcessEnv = process.env): ListmonkConfig | null {
	const url = env.LISTMONK_URL?.trim();
	const user = env.LISTMONK_USER?.trim();
	const pass = env.LISTMONK_PASS?.trim();
	const listId = positiveInt(env.LISTMONK_LIST_ID);
	if (!url || !user || !pass || !listId) return null;
	return {
		base: url.replace(/\/+$/, ''),
		headers: {
			'Content-Type': 'application/json',
			Authorization: 'Basic ' + Buffer.from(`${user}:${pass}`).toString('base64')
		},
		listId,
		welcomeTemplateId: positiveInt(env.LISTMONK_WELCOME_TEMPLATE_ID)
	};
}

export type SyncAction = 'subscribe' | 'unsubscribe' | 'none';

/**
 * Decides what a change to a subscriber record means for the list.
 * Edits that don't touch the subscription (say, staff fixing the source) do
 * nothing, so they can't quietly re-add someone who unsubscribed by email.
 */
export function syncAction(change: {
	operation: 'create' | 'update';
	status?: string | null;
	previousStatus?: string | null;
	/** True when the change came from a signup form rather than the admin. */
	isSignup?: boolean;
}): SyncAction {
	const status = change.status ?? 'subscribed';
	if (status === 'unsubscribed') {
		return change.operation === 'update' && change.previousStatus !== 'unsubscribed'
			? 'unsubscribe'
			: 'none';
	}
	if (change.operation === 'create' || change.isSignup) return 'subscribe';
	return change.previousStatus === 'unsubscribed' ? 'subscribe' : 'none';
}

export type SubscribeOutcome =
	| 'added' // now on the list, and was not before
	| 'already' // was on the list already
	| 'skipped-unsubscribed' // unsubscribed in Listmonk and resubscribe was not allowed
	| 'skipped-blocklisted'; // blocklisted in Listmonk; never touched

export type UnsubscribeOutcome = 'unsubscribed' | 'not-found';

interface ListmonkSubscriber {
	id?: number;
	email?: string;
	status?: string;
	lists?: Array<{ id?: number; subscription_status?: string }>;
}

// Errors carry the HTTP status only: Listmonk response bodies can echo the
// subscriber's email, which should not end up in logs.
export class ListmonkError extends Error {
	constructor(step: string, status: number) {
		super(`Listmonk ${step} failed with status ${status}`);
	}
}

function request(
	cfg: ListmonkConfig,
	path: string,
	init: { method?: string; body?: unknown },
	fetchFn: typeof fetch
): Promise<Response> {
	return fetchFn(`${cfg.base}${path}`, {
		method: init.method ?? 'GET',
		headers: cfg.headers,
		body: init.body === undefined ? undefined : JSON.stringify(init.body),
		signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
	});
}

async function findSubscriber(
	cfg: ListmonkConfig,
	by: { email: string } | { uuid: string },
	fetchFn: typeof fetch
): Promise<ListmonkSubscriber | null> {
	const [column, value] = 'email' in by ? ['email', by.email] : ['uuid', by.uuid];
	const query = encodeURIComponent(`subscribers.${column}='${value.replace(/'/g, "''")}'`);
	const res = await request(cfg, `/api/subscribers?query=${query}`, {}, fetchFn);
	if (!res.ok) throw new ListmonkError('subscriber lookup', res.status);
	const body = (await res.json().catch(() => ({}))) as {
		data?: { results?: ListmonkSubscriber[] };
	};
	const subscriber = body.data?.results?.[0];
	return typeof subscriber?.id === 'number' ? subscriber : null;
}

/**
 * Puts one address on the list, already confirmed (the signup form is the
 * opt-in, so Listmonk sends no "confirm your subscription" email).
 *
 * `resubscribe` says whether to re-add someone who unsubscribed through an
 * email link. A fresh signup may; a bulk copy must not.
 */
export async function subscribeToList(
	cfg: ListmonkConfig,
	input: { email: string; source?: string | null; resubscribe: boolean },
	fetchFn: typeof fetch = fetch
): Promise<SubscribeOutcome> {
	const email = input.email.trim().toLowerCase();
	const created = await request(
		cfg,
		'/api/subscribers',
		{
			method: 'POST',
			body: {
				email,
				name: email.split('@')[0],
				status: 'enabled',
				lists: [cfg.listId],
				attribs: { site: 'smoqesignals', source: input.source || 'site' },
				preconfirm_subscriptions: true
			}
		},
		fetchFn
	);
	if (created.ok) return 'added';
	if (created.status !== 409) throw new ListmonkError('subscribe', created.status);

	// 409: the address already exists somewhere on this Listmonk instance.
	const subscriber = await findSubscriber(cfg, { email }, fetchFn);
	if (!subscriber) throw new ListmonkError('subscriber lookup after conflict', 404);
	if (subscriber.status === 'blocklisted') return 'skipped-blocklisted';

	const current = subscriber.lists?.find((list) => list.id === cfg.listId);
	if (current && current.subscription_status !== 'unsubscribed') return 'already';
	if (current && !input.resubscribe) return 'skipped-unsubscribed';

	const added = await request(
		cfg,
		'/api/subscribers/lists',
		{
			method: 'PUT',
			body: {
				ids: [subscriber.id],
				action: 'add',
				target_list_ids: [cfg.listId],
				status: 'confirmed'
			}
		},
		fetchFn
	);
	if (!added.ok) throw new ListmonkError('list add', added.status);
	return 'added';
}

/** Marks the address unsubscribed on the list. Other lists are left alone. */
export async function unsubscribeFromList(
	cfg: ListmonkConfig,
	email: string,
	fetchFn: typeof fetch = fetch
): Promise<UnsubscribeOutcome> {
	const subscriber = await findSubscriber(cfg, { email: email.trim().toLowerCase() }, fetchFn);
	if (!subscriber) return 'not-found';
	await unsubscribeById(cfg, subscriber.id as number, fetchFn);
	return 'unsubscribed';
}

async function unsubscribeById(cfg: ListmonkConfig, id: number, fetchFn: typeof fetch) {
	const res = await request(
		cfg,
		'/api/subscribers/lists',
		{
			method: 'PUT',
			body: { ids: [id], action: 'unsubscribe', target_list_ids: [cfg.listId] }
		},
		fetchFn
	);
	if (!res.ok) throw new ListmonkError('unsubscribe', res.status);
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isSubscriberUUID(value: unknown): value is string {
	return typeof value === 'string' && UUID_PATTERN.test(value);
}

/**
 * Unsubscribes the person behind an unsubscribe link. The link carries the
 * subscriber's Listmonk UUID ({{ .Subscriber.UUID }} in a template), which is
 * random and so doubles as proof the link came from their own email.
 * Returns their address so the Payload record can be updated to match.
 */
export async function unsubscribeByUUID(
	cfg: ListmonkConfig,
	uuid: string,
	fetchFn: typeof fetch = fetch
): Promise<{ outcome: 'unsubscribed'; email: string } | { outcome: 'not-found' }> {
	if (!isSubscriberUUID(uuid)) return { outcome: 'not-found' };
	const subscriber = await findSubscriber(cfg, { uuid: uuid.toLowerCase() }, fetchFn);
	if (!subscriber?.email) return { outcome: 'not-found' };
	await unsubscribeById(cfg, subscriber.id as number, fetchFn);
	return { outcome: 'unsubscribed', email: subscriber.email.toLowerCase() };
}

/** Sends the welcome template. Returns false when no template is configured. */
export async function sendWelcome(
	cfg: ListmonkConfig,
	email: string,
	fetchFn: typeof fetch = fetch
): Promise<boolean> {
	if (!cfg.welcomeTemplateId) return false;
	const res = await request(
		cfg,
		'/api/tx',
		{
			method: 'POST',
			body: {
				subscriber_email: email.trim().toLowerCase(),
				template_id: cfg.welcomeTemplateId,
				content_type: 'html'
			}
		},
		fetchFn
	);
	if (!res.ok) throw new ListmonkError('welcome email', res.status);
	return true;
}

interface Logger {
	info: (message: string) => void;
	error: (message: string) => void;
}

/**
 * Called from the collection hook. Never throws: a Listmonk outage must not
 * fail a signup that Payload has already saved. Failures are logged and can
 * be repaired by re-running `pnpm sync:listmonk`.
 */
export async function syncSubscriberChange(
	change: Parameters<typeof syncAction>[0] & {
		email: string;
		source?: string | null;
		/** True when Listmonk was the one that told us, so there is nothing to send back. */
		alreadySynced?: boolean;
	},
	logger: Logger,
	cfg: ListmonkConfig | null = listmonkConfig(),
	fetchFn: typeof fetch = fetch
): Promise<void> {
	if (!cfg || !change.email || change.alreadySynced) return;
	const action = syncAction(change);
	try {
		if (action === 'subscribe') {
			const outcome = await subscribeToList(
				cfg,
				{ email: change.email, source: change.source, resubscribe: true },
				fetchFn
			);
			if (outcome === 'added' && change.isSignup) await sendWelcome(cfg, change.email, fetchFn);
		} else if (action === 'unsubscribe') {
			await unsubscribeFromList(cfg, change.email, fetchFn);
		}
	} catch (error) {
		const reason = error instanceof Error ? error.message : 'unknown error';
		logger.error(`Listmonk sync (${action}) did not complete: ${reason}`);
	}
}
