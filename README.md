# Rhizmon O. Poquiz — Multi-Page Portfolio & Admin CMS

A multi-page developer portfolio inspired by Kentaro Miura's *Berserk* manga aesthetic blended with modern editorial web UI—featuring deep ink-charcoal backgrounds, bone-parchment typography, etched steel panel borders, subtle halftone screentones, dark crimson accents, cursor-following reticle & spotlight effects, and an integrated Admin CMS at `/index/admin`.

## Routes

- `/` and `/index.html` — **Home:** Hero showcase, identity dossier, craft pillars, Activ8 OJT callout, featured projects, and route navigation deck.
- `/projects` — **Projects:** Full archive with category filters, Cloudflare Workers staging status badges, live staging links, and interactive project dossier modals.
- `/about` — **About & Resume:** Profile narrative, journey field notes, Activ8 OJT & experience timeline, technical skills matrix, downloadable/printable resume (`/Assets/Poquiz_Resume.pdf`), and Cisco certificate lightbox.
- `/contact` — **Contact:** Direct email dispatch, social links, and Formspree-backed inquiry form.
- `/index/admin` (and `/admin`) — **Admin CMS:** Protected management console for Projects, Experience/OJT, Skills, Site Settings, Social Links, and JSON Export/Import.

Vercel rewrites are configured in `vercel.json` so direct page loads and browser refreshes on all routes resolve cleanly without 404 errors.

## Local Development (`npm`)

```bash
npm install
npm run dev
```

Build and preview the production bundle locally:

```bash
npm run build
npm run preview
```

## Admin CMS Credentials & Security Note

Default local dev credentials configured in `.env.example` and `src/store/auth.ts`:

- **Email:** `rhizmonpoquiz@gmail.com`
- **Password:** `adminpassword123`

> **Production Security Note:** Client-side Vite environment variables (`VITE_*`) are bundled into static browser JavaScript and should **never** be treated as server-side secrets. For production deployments:
> 1. Override `VITE_ADMIN_EMAIL` and either `VITE_ADMIN_PASSWORD` or `VITE_ADMIN_PASSWORD_SHA256` (a SHA-256 hex digest) in a private `.env` file or Vercel Environment Variables so the default password is never used in production, **or**
> 2. Move authentication and CMS persistence to a serverless backend (e.g., Vercel Serverless Functions or Cloudflare Workers + D1) with hashed passwords (Argon2/bcrypt) and `HttpOnly` session cookies.

CMS edits are saved immediately to `localStorage` for live preview across the site. Use **Export JSON** in `/index/admin` and replace `src/data/seedData.json` to commit updates permanently to the repository.
