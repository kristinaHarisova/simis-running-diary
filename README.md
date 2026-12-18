# Šimi's Running Diary

A private Astro site on Cloudflare Workers. Postcards are rendered on the phone and saved as finished PNGs in a private R2 bucket; the original photo and editable text are not uploaded.

Each original marathon postcard has one photo, handwritten message lines and a city-specific stamp and background. The prefilled postal code identifies the city centre, not the race venue. Added runs and renamed races use a generic design without an assumed distance; changing an original stop's city also replaces its city-specific design.

Use **Edit** beside the lock button to change the introduction directly in place, add a 2027 run, or select a stop on the route to change its name, place or date. The introduction can be saved with **Uložiť úvod** or by clicking **Edit** again to leave edit mode. Edit mode remains active across reloads until switched off; an unsaved introduction draft is retained in the current browser tab. The cross removes a stop after confirmation; its postcards remain archived in R2 but are no longer shown. Stops and the introduction are shared between devices. Stops appear in date order; editing them does not move or alter their saved postcards. A saved postcard counts as completing a stop. The finish opens only after every current stop has a saved postcard, including newly added stops. Its annual recap is not yet designed.

The photo appears in a landscape Polaroid-style frame; its crop can be repositioned and zoomed before saving. Previously saved postcards remain unchanged.

## Cloudflare setup

1. Enable R2 on your Cloudflare account and create a bucket named `simis-running-diary-postcards` (or change `bucket_name` in `wrangler.jsonc`). Keep public access disabled. R2 requires a subscription and may charge for use above the free allowance.
2. Install dependencies with `npm install` and log in with `npx wrangler login`.
3. Set a strong, unique diary password (8–256 characters; longer is safer) using `npx wrangler secret put DIARY_PASSWORD`. Share it privately with Šimi.
4. Set an independent, randomly generated secret of at least 32 characters using `npx wrangler secret put SESSION_SECRET`. Do not reuse the diary password. Rotating this secret signs out all devices.
5. Run `npm run deploy`, or connect the repository to Workers Builds with `npm run build` as the build command and `npx wrangler deploy` as the deploy command. Configure both secrets in the Worker.

The login rate limiter is approximate and per Cloudflare location; use a high-entropy password. The diary and postcard API are private, but anyone with the password can view, add, and delete postcards. Download important images as backups. Sessions expire after 30 days or when the session secret is changed. All requests run through the Worker for privacy and count towards its request allowance; monitor both Workers and R2 usage.

## Local development

Create a `.dev.vars` file containing `DIARY_PASSWORD="..."` and `SESSION_SECRET="..."` with values meeting the length requirements above. Never commit this file. Run `npm run dev`. Wrangler stores local R2 data separately from the deployed bucket. Run `npm test` for Worker tests.

The earlier prototype's diary entries and finish times remain in the browser's local storage but are not shown or migrated to R2. Only newly saved postcards appear in this version.
