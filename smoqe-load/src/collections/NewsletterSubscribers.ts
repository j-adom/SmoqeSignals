import type { CollectionConfig } from 'payload';
import { notifyNewsletter } from '../email/notify';
import { syncSubscriberChange } from '../listmonk';
import { admins, denyPublic, staffOrAdmins } from '../access';

const NewsletterSubscribers: CollectionConfig = {
	slug: 'newsletterSubscribers',
	admin: {
		useAsTitle: 'email',
		defaultColumns: ['email', 'source', 'status', 'createdAt'],
		group: 'Inbox'
	},
	access: {
		create: denyPublic,
		delete: admins,
		read: staffOrAdmins,
		update: staffOrAdmins
	},
	fields: [
		{ name: 'email', type: 'email', required: true, unique: true, index: true },
		{
			name: 'source',
			type: 'text',
			admin: { description: 'Where the signup came from (footer, home-band…).' }
		},
		{
			name: 'status',
			type: 'select',
			defaultValue: 'subscribed',
			admin: { position: 'sidebar' },
			options: [
				{ label: 'Subscribed', value: 'subscribed' },
				{ label: 'Unsubscribed', value: 'unsubscribed' }
			]
		}
	],
	hooks: {
		afterChange: [
			async ({ doc, previousDoc, operation, req, context }) => {
				const subscriber = doc as { email?: string; source?: string; status?: string };
				if (operation === 'create') {
					await notifyNewsletter(req.payload, String(subscriber.email ?? ''));
				}
				// Mirror the change to the Listmonk list. Logs and carries on if
				// Listmonk is down, so the signup itself never fails.
				await syncSubscriberChange(
					{
						email: String(subscriber.email ?? ''),
						source: subscriber.source,
						operation,
						status: subscriber.status,
						previousStatus: (previousDoc as { status?: string } | undefined)?.status,
						isSignup: context?.newsletterSignup === true,
						alreadySynced: context?.listmonkSynced === true
					},
					req.payload.logger
				);
			}
		]
	}
};

export default NewsletterSubscribers;
