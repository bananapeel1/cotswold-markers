# TrailTap

The Cotswold Way marker app at [trailtap.uk](https://trailtap.uk): walkers tap
or scan a plate on a waymark post to see what's nearby, the way ahead and the
story of the spot. Next.js (App Router), Firebase (Firestore, Auth, Storage)
and Mapbox, hosted on [Spacefast](https://spacefast.com).

See [ADMIN-GUIDE.md](ADMIN-GUIDE.md) for running the site day to day.

## Local development

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # vitest
```

Server code reads Firebase credentials from `FIREBASE_SERVICE_ACCOUNT_KEY`
(the service-account JSON) or a key file named by
`GOOGLE_APPLICATION_CREDENTIALS`. Without either, the data loaders fall back
to the JSON in `public/data`.

## Hosting: Spacefast

The site runs on the Spacefast Space `trailtap` (team-only to edit, public to
view). This checkout is linked to it in `.spacefast/state.json`. You need the
Spacefast CLI (`npm install -g spacefast`, then `sf login`).

Spacefast runs the app as a Worker (via OpenNext), not as Node.js. Two things
follow from that:

- **No `firebase-admin`.** It can't load in a Worker. `src/lib/gcp/` holds
  small clients for Firestore, Auth, Storage and App Check over Google's
  REST APIs, with the same shape as firebase-admin; use them through
  `src/lib/firebase.ts`.
- **No files on disk at runtime.** `public/` and `node_modules/` aren't on the
  function's filesystem. `scripts/generate-public-data.mjs` (run on `prebuild`
  and `postinstall`) embeds `public/data/**` and the link-preview image's
  fonts and logo into `src/generated/` (gitignored). Read public data files
  with `readPublicFile()` from `src/lib/publicFile.ts`.

### Deploying

```bash
npm run deploy:preview     # builds and publishes a private preview version
```

The command prints the preview URL (`https://trailtap--vN.space.fast`),
viewable by the team only. Check it, then make it live from the Spacefast
dashboard, or with `sf promote <version-id> --space trailtap`.

Pushing to GitHub does not deploy.

### Settings (Space variables)

| Variable | What it is |
| --- | --- |
| `APP_ENV` | `production` on Live, `preview` on previews. Only production writes to the real launch list and hides `/launch-preview`. |
| `NEXT_PUBLIC_BASE_URL` | `https://trailtap.uk`, used for canonical, sitemap and share links. Baked in at build time. |
| `FIREBASE_SERVICE_ACCOUNT_KEY` | Service-account JSON (secret). |
| `ADMIN_PASSWORD` | Admin login (secret). |
| `NEXT_PUBLIC_MAPBOX_TOKEN`, `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` | Public browser keys. |
| `GOOGLE_CLOUD_VISION_API_KEY` | Photo moderation (secret). |
| `ELEVENLABS_API_KEY` | Audio narration (secret, optional). |

```bash
sf env list --space trailtap
sf env set NAME --space trailtap --value-from-stdin   # secrets
```

**Build locally with the browser keys.** The site is built on your machine,
and `NEXT_PUBLIC_*` values are written into the browser code at build time.
Space variables only reach the server, and Spacefast keeps the Mapbox and
reCAPTCHA keys write-only, so `sf env pull` skips them. Put them in a
gitignored `.env.local` before `npm run deploy:preview`:

```bash
NEXT_PUBLIC_BASE_URL=https://trailtap.uk
NEXT_PUBLIC_MAPBOX_TOKEN=pk....   # from the Mapbox account; restricted to trailtap.uk
```

Without the Mapbox token every map on the site is blank.

### Domain

`trailtap.uk` is registered at Namecheap; its DNS (Namecheap BasicDNS) points
the apex at Spacefast (A records `192.0.79.141` and `192.0.79.191`) and
`www` at the apex (CNAME). `www` redirects to `trailtap.uk`. The MX, SPF and
DKIM records are for Namecheap Private Email; leave them alone.
