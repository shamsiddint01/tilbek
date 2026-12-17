# BlackPearl Frontend

Standalone React, TypeScript, and Vite application for the BlackPearl vocabulary platform.

## Development

From the repository root:

```sh
cp frontend/.env.example frontend/.env
npm --prefix frontend run dev
```

`VITE_API_BASE_URL` points to the backend API root. The local default is `http://localhost:8888/api`.
Development uses the built-in demo API by default. Demo accounts are `user` / `123` and `admin` / `123`; demo changes are held in memory and reset on refresh. Set `VITE_DEMO_MODE=false` to use the configured backend instead. Demo mode is disabled in production builds.

To populate a configured PostgreSQL database with the same demo accounts and sample vocabulary, run the migration and demo seed from the repository root:

```sh
npm run db:migrate
npm run seed:demo
```

The database seed is for local/demo environments only and refuses to run when `NODE_ENV=production`.

Other useful commands:

```sh
npm --prefix frontend run typecheck
npm --prefix frontend run lint
npm --prefix frontend run build
```

## Routes

- `/login`
- `/dictionary`
- `/vocabulary`
- `/progress`
- `/profile`

Demo mode provides sample dictionary entries, translations, progress, word lists, and role-based user administration without requiring a running backend. In backend mode, the frontend uses the API capabilities currently available.

The interface currently supports Uzbek, English, and Russian.
