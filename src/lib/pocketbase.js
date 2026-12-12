// Address of the PocketBase backend. Defaults to the production instance;
// `npm run dev:local` points the app at a local dev instance via VITE_POCKETBASE_URL.
export const PB_URL = (
	import.meta.env.VITE_POCKETBASE_URL || 'https://sab-roddahn.kruw.de/'
).replace(/\/?$/, '/');
