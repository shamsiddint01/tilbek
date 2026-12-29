# BlackPearl superadmin site

Separate frontend for Super Admins: accounts, administrators, roles, the audit log and the system settings. Words are edited in `../admin-frontend`. All sites use the same backend.

- Dev: `npm run dev` (http://localhost:5175), or `npm run dev` in the project root to start everything
- Build: `npm run build` (output in `dist/`)
- `VITE_API_BASE_URL` sets the backend address (default `http://localhost:8888/api`)

Online, each site is built from its own folder only, so files shared with `../admin-frontend` (`components/ui`, `theme`, `services/http.ts` and the user and audit log pages) are copies. Change them in both.
