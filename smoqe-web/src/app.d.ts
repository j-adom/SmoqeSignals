// See https://svelte.dev/docs/kit/types#app.d.ts
declare global {
	interface Window {
		// Rybbit analytics, loaded in app.html
		rybbit?: {
			event?: (name: string, properties?: Record<string, string | number>) => void;
		};
	}
	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		// interface PageState {}
		interface Platform {
			env?: {
				PAYLOAD_API_URL?: string;
				PUBLIC_SITE_URL?: string;
			};
		}
	}
}

export {};
