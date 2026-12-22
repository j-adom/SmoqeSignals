import config from '@payload-config';
import { getPayload } from 'payload';
import { isSubscriberUUID, listmonkConfig, unsubscribeByUUID } from '../../../../../listmonk';
import {
	isStorefrontRequest,
	PublicAPIError,
	publicAPIErrorResponse,
	readJSONBody
} from '../../../../../public-api';

export const dynamic = 'force-dynamic';

// The storefront's /unsubscribe page posts here with the subscriber ID from
// the email link. Listmonk is unsubscribed first (it is what sends), then the
// Payload record is updated so the admin shows the same thing.
export async function POST(request: Request) {
	if (!isStorefrontRequest(request)) {
		return Response.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });
	}
	try {
		const { id } = await readJSONBody(request);
		if (!isSubscriberUUID(id)) throw new PublicAPIError('Unknown unsubscribe link.', 404);

		const cfg = listmonkConfig();
		if (!cfg) throw new PublicAPIError('Unsubscribe is not available right now.', 503);

		const result = await unsubscribeByUUID(cfg, id);
		if (result.outcome === 'not-found') {
			throw new PublicAPIError('Unknown unsubscribe link.', 404);
		}

		const payload = await getPayload({ config });
		const existing = await payload.find({
			collection: 'newsletterSubscribers',
			where: { email: { equals: result.email } },
			limit: 1
		});
		if (existing.docs[0] && existing.docs[0].status !== 'unsubscribed') {
			await payload.update({
				collection: 'newsletterSubscribers',
				id: existing.docs[0].id,
				data: { status: 'unsubscribed' },
				// Listmonk already knows; the hook has nothing to send back.
				context: { listmonkSynced: true }
			});
		}
		return Response.json({ ok: true });
	} catch (error) {
		if (error instanceof PublicAPIError) return publicAPIErrorResponse(error);
		console.error(error instanceof Error ? error.message : 'Unsubscribe failed');
		return Response.json({ ok: false, error: 'Could not unsubscribe.' }, { status: 502 });
	}
}
