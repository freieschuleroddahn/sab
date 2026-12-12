# SAB – Schüler\*innen-Arbeitsbuch

## Local development with a local PocketBase

`npm run dev` talks to the production PocketBase (sab-roddahn.kruw.de). For development, tests
and demos, run the app against a local PocketBase with made-up sample data instead:

```bash
npm ci
npm run dev:local        # downloads PocketBase into .pocketbase/ on first start
npm run dev:local:stop   # stops it again
npm run dev:local:reset  # stops it and deletes the local database (seeded anew on next start)
```

It prints the app's address (first free port from 5173) and PocketBase's (first free port from
8090); `.dev-local.json` holds both. Logins:

- App: `demo` / `demo12345` (a sample student with some progress)
- PocketBase admin UI (`<pocketbase>/_/`): `admin@sab.local` / `admin12345`

The schema in `pocketbase/pb_migrations/1765400000_schema.js` is the production schema, exported
from its admin UI (Settings → Export collections); the sample data is
`pocketbase/pb_migrations/1765400001_seed.js` with files from `pocketbase/seed-files/`. Collection
changes made in the local admin UI are written as new migration files into
`pocketbase/pb_migrations/`. The app reads the backend address from `VITE_POCKETBASE_URL`
(`src/lib/pocketbase.js`) and falls back to production.

## SvelteKit

Everything you need to build a Svelte project, powered by [`create-svelte`](https://github.com/sveltejs/kit/tree/main/packages/create-svelte).

## Creating a project

If you're seeing this, you've probably already done this step. Congrats!

```bash
# create a new project in the current directory
npm create svelte@latest

# create a new project in my-app
npm create svelte@latest my-app
```

## Developing

Once you've created a project and installed dependencies with `npm install` (or `pnpm install` or `yarn`), start a development server:

```bash
npm run dev

# or start the server and open the app in a new browser tab
npm run dev -- --open
```

## Building

To create a production version of your app:

```bash
npm run build
```

You can preview the production build with `npm run preview`.

> To deploy your app, you may need to install an [adapter](https://kit.svelte.dev/docs/adapters) for your target environment.
