import { describe, expect, it } from 'vitest';
import {
	listmonkConfig,
	sendWelcome,
	subscribeToList,
	syncAction,
	syncSubscriberChange,
	unsubscribeByUUID,
	unsubscribeFromList,
	type ListmonkConfig
} from './listmonk';

const cfg: ListmonkConfig = {
	base: 'https://lists.example.com',
	headers: { Authorization: 'Basic x' },
	listId: 7,
	welcomeTemplateId: 3
};

type Call = { method: string; path: string; body?: Record<string, unknown> };

/** Fake Listmonk: answers each request from a queue and records what was sent. */
function fakeFetch(responses: Array<{ status: number; json?: unknown }>) {
	const calls: Call[] = [];
	const fetchFn = (async (url: string | URL | Request, init?: RequestInit) => {
		calls.push({
			method: init?.method ?? 'GET',
			path: String(url).replace(cfg.base, ''),
			body: init?.body ? JSON.parse(String(init.body)) : undefined
		});
		const next = responses.shift();
		if (!next) throw new Error('unexpected request');
		return Response.json(next.json ?? {}, { status: next.status });
	}) as typeof fetch;
	return { fetchFn, calls };
}

const found = (subscriber: unknown) => ({ status: 200, json: { data: { results: [subscriber] } } });

describe('listmonkConfig', () => {
	const full: NodeJS.ProcessEnv = {
		NODE_ENV: 'test',
		LISTMONK_URL: 'https://lists.example.com/',
		LISTMONK_USER: 'api',
		LISTMONK_PASS: 'secret',
		LISTMONK_LIST_ID: '7'
	};

	it('is off unless every setting is present', () => {
		expect(listmonkConfig({ NODE_ENV: 'test' })).toBeNull();
		expect(listmonkConfig({ ...full, LISTMONK_PASS: '' })).toBeNull();
		expect(listmonkConfig({ ...full, LISTMONK_LIST_ID: 'abc' })).toBeNull();
	});

	it('trims the trailing slash and treats the welcome template as optional', () => {
		const config = listmonkConfig(full);
		expect(config?.base).toBe('https://lists.example.com');
		expect(config?.listId).toBe(7);
		expect(config?.welcomeTemplateId).toBeUndefined();
	});
});

describe('syncAction', () => {
	it('subscribes new records and form signups', () => {
		expect(syncAction({ operation: 'create', status: 'subscribed' })).toBe('subscribe');
		expect(
			syncAction({ operation: 'update', status: 'subscribed', previousStatus: 'subscribed', isSignup: true })
		).toBe('subscribe');
	});

	it('ignores edits that leave the subscription alone', () => {
		expect(
			syncAction({ operation: 'update', status: 'subscribed', previousStatus: 'subscribed' })
		).toBe('none');
		expect(
			syncAction({ operation: 'update', status: 'unsubscribed', previousStatus: 'unsubscribed' })
		).toBe('none');
	});

	it('follows a status change made in the admin', () => {
		expect(
			syncAction({ operation: 'update', status: 'unsubscribed', previousStatus: 'subscribed' })
		).toBe('unsubscribe');
		expect(
			syncAction({ operation: 'update', status: 'subscribed', previousStatus: 'unsubscribed' })
		).toBe('subscribe');
	});
});

describe('subscribeToList', () => {
	it('creates a confirmed subscriber tagged with the signup source', async () => {
		const { fetchFn, calls } = fakeFetch([{ status: 200 }]);
		const outcome = await subscribeToList(
			cfg,
			{ email: ' Fan@Example.com ', source: 'pulled-pit:instagram', resubscribe: true },
			fetchFn
		);
		expect(outcome).toBe('added');
		expect(calls).toHaveLength(1);
		expect(calls[0].body).toMatchObject({
			email: 'fan@example.com',
			lists: [7],
			preconfirm_subscriptions: true,
			attribs: { site: 'smoqesignals', source: 'pulled-pit:instagram' }
		});
	});

	it('adds an existing subscriber who is not on the list yet', async () => {
		const { fetchFn, calls } = fakeFetch([
			{ status: 409 },
			found({ id: 42, status: 'enabled', lists: [{ id: 1, subscription_status: 'confirmed' }] }),
			{ status: 200 }
		]);
		expect(await subscribeToList(cfg, { email: 'a@b.co', resubscribe: false }, fetchFn)).toBe('added');
		expect(calls[2]).toMatchObject({
			method: 'PUT',
			path: '/api/subscribers/lists',
			body: { ids: [42], action: 'add', target_list_ids: [7], status: 'confirmed' }
		});
	});

	it('leaves someone already on the list alone', async () => {
		const { fetchFn, calls } = fakeFetch([
			{ status: 409 },
			found({ id: 42, status: 'enabled', lists: [{ id: 7, subscription_status: 'confirmed' }] })
		]);
		expect(await subscribeToList(cfg, { email: 'a@b.co', resubscribe: true }, fetchFn)).toBe('already');
		expect(calls).toHaveLength(2);
	});

	it('does not re-add an unsubscribed person during a bulk copy', async () => {
		const { fetchFn, calls } = fakeFetch([
			{ status: 409 },
			found({ id: 42, status: 'enabled', lists: [{ id: 7, subscription_status: 'unsubscribed' }] })
		]);
		expect(await subscribeToList(cfg, { email: 'a@b.co', resubscribe: false }, fetchFn)).toBe(
			'skipped-unsubscribed'
		);
		expect(calls).toHaveLength(2);
	});

	it('re-adds an unsubscribed person who signs up again', async () => {
		const { fetchFn } = fakeFetch([
			{ status: 409 },
			found({ id: 42, status: 'enabled', lists: [{ id: 7, subscription_status: 'unsubscribed' }] }),
			{ status: 200 }
		]);
		expect(await subscribeToList(cfg, { email: 'a@b.co', resubscribe: true }, fetchFn)).toBe('added');
	});

	it('never touches a blocklisted subscriber', async () => {
		const { fetchFn, calls } = fakeFetch([
			{ status: 409 },
			found({ id: 42, status: 'blocklisted', lists: [] })
		]);
		expect(await subscribeToList(cfg, { email: 'a@b.co', resubscribe: true }, fetchFn)).toBe(
			'skipped-blocklisted'
		);
		expect(calls).toHaveLength(2);
	});

	it('throws on an unexpected status without leaking the address', async () => {
		const { fetchFn } = fakeFetch([{ status: 401, json: { message: 'bad auth for a@b.co' } }]);
		await expect(
			subscribeToList(cfg, { email: 'a@b.co', resubscribe: true }, fetchFn)
		).rejects.toThrow('Listmonk subscribe failed with status 401');
	});
});

describe('unsubscribeFromList', () => {
	it('unsubscribes from this list only', async () => {
		const { fetchFn, calls } = fakeFetch([found({ id: 42, status: 'enabled', lists: [] }), { status: 200 }]);
		expect(await unsubscribeFromList(cfg, 'a@b.co', fetchFn)).toBe('unsubscribed');
		expect(calls[1].body).toEqual({ ids: [42], action: 'unsubscribe', target_list_ids: [7] });
	});

	it('reports an address Listmonk has never seen', async () => {
		const { fetchFn } = fakeFetch([{ status: 200, json: { data: { results: [] } } }]);
		expect(await unsubscribeFromList(cfg, 'a@b.co', fetchFn)).toBe('not-found');
	});
});

describe('unsubscribeByUUID', () => {
	const uuid = '0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d';

	it('unsubscribes the person behind the link and returns their address', async () => {
		const { fetchFn, calls } = fakeFetch([found({ id: 42, email: 'Fan@Example.com' }), { status: 200 }]);
		expect(await unsubscribeByUUID(cfg, uuid, fetchFn)).toEqual({
			outcome: 'unsubscribed',
			email: 'fan@example.com'
		});
		expect(decodeURIComponent(calls[0].path)).toContain(`subscribers.uuid='${uuid}'`);
		expect(calls[1].body).toEqual({ ids: [42], action: 'unsubscribe', target_list_ids: [7] });
	});

	it('rejects anything that is not a UUID without calling Listmonk', async () => {
		const { fetchFn, calls } = fakeFetch([]);
		expect(await unsubscribeByUUID(cfg, "x' OR '1'='1", fetchFn)).toEqual({ outcome: 'not-found' });
		expect(calls).toHaveLength(0);
	});

	it('reports a link Listmonk does not recognize', async () => {
		const { fetchFn } = fakeFetch([{ status: 200, json: { data: { results: [] } } }]);
		expect(await unsubscribeByUUID(cfg, uuid, fetchFn)).toEqual({ outcome: 'not-found' });
	});
});

describe('sendWelcome', () => {
	it('does nothing without a template', async () => {
		const { fetchFn, calls } = fakeFetch([]);
		expect(await sendWelcome({ ...cfg, welcomeTemplateId: undefined }, 'a@b.co', fetchFn)).toBe(false);
		expect(calls).toHaveLength(0);
	});
});

describe('syncSubscriberChange', () => {
	const logger = () => {
		const errors: string[] = [];
		return { errors, info: () => undefined, error: (message: string) => void errors.push(message) };
	};

	it('does nothing when the sync is not configured', async () => {
		const { fetchFn, calls } = fakeFetch([]);
		await syncSubscriberChange({ email: 'a@b.co', operation: 'create' }, logger(), null, fetchFn);
		expect(calls).toHaveLength(0);
	});

	it('welcomes a new subscriber who came through a signup form', async () => {
		const { fetchFn, calls } = fakeFetch([{ status: 200 }, { status: 200 }]);
		await syncSubscriberChange(
			{ email: 'a@b.co', operation: 'create', status: 'subscribed', isSignup: true },
			logger(),
			cfg,
			fetchFn
		);
		expect(calls.map((call) => call.path)).toEqual(['/api/subscribers', '/api/tx']);
		expect(calls[1].body).toMatchObject({ subscriber_email: 'a@b.co', template_id: 3 });
	});

	it('sends no welcome to someone already on the list or added by staff', async () => {
		const repeat = fakeFetch([
			{ status: 409 },
			found({ id: 42, status: 'enabled', lists: [{ id: 7, subscription_status: 'confirmed' }] })
		]);
		await syncSubscriberChange(
			{ email: 'a@b.co', operation: 'update', previousStatus: 'subscribed', isSignup: true },
			logger(),
			cfg,
			repeat.fetchFn
		);
		expect(repeat.calls.some((call) => call.path === '/api/tx')).toBe(false);

		const staff = fakeFetch([{ status: 200 }]);
		await syncSubscriberChange({ email: 'a@b.co', operation: 'create' }, logger(), cfg, staff.fetchFn);
		expect(staff.calls).toHaveLength(1);
	});

	it('sends nothing back when the change came from Listmonk', async () => {
		const { fetchFn, calls } = fakeFetch([]);
		await syncSubscriberChange(
			{
				email: 'a@b.co',
				operation: 'update',
				status: 'unsubscribed',
				previousStatus: 'subscribed',
				alreadySynced: true
			},
			logger(),
			cfg,
			fetchFn
		);
		expect(calls).toHaveLength(0);
	});

	it('logs and carries on when Listmonk is down', async () => {
		const log = logger();
		const failing = (async () => {
			throw new Error('connect ECONNREFUSED');
		}) as unknown as typeof fetch;
		await expect(
			syncSubscriberChange({ email: 'a@b.co', operation: 'create' }, log, cfg, failing)
		).resolves.toBeUndefined();
		expect(log.errors).toEqual(['Listmonk sync (subscribe) did not complete: connect ECONNREFUSED']);
	});
});
