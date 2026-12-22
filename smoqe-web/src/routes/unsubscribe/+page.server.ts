import type { Actions, PageServerLoad } from './$types';
import { fail } from '@sveltejs/kit';
import { unsubscribeNewsletter } from '$lib/server/payload';

const ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Opening the link only shows the page. Nothing changes until the button is
// pressed, because mail scanners open every link in an email on their own.
export const load: PageServerLoad = ({ url }) => {
	const id = url.searchParams.get('id') || '';
	return { id: ID_PATTERN.test(id) ? id : '' };
};

export const actions: Actions = {
	default: async ({ request, fetch }) => {
		const form = await request.formData();
		const id = String(form.get('id') || '');
		if (!ID_PATTERN.test(id)) return fail(400, { problem: 'not-found' as const });

		const result = await unsubscribeNewsletter(id, fetch);
		if (result === 'done') return { done: true };
		return fail(result === 'not-found' ? 404 : 502, { problem: result });
	}
};
