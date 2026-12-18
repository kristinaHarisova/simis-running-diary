# Šimi's Running Diary

A private Astro site on Cloudflare Workers. Postcards are rendered on the phone. A PNG preview, original photo or video and editable text are stored in a private R2 bucket so a postcard can be edited again on another device.

Each original marathon postcard has one photo or video, handwritten message lines and a city-specific stamp and background. The prefilled postal code identifies the city centre, not the race venue. Added runs and renamed races use a generic design without an assumed distance; changing an original stop's city also replaces its city-specific design.

Use **Edit** beside the lock button to change the introduction directly in place, add a 2027 run, or select a stop on the route to change its name, place or date. The introduction can be saved with **Uložiť úvod** or by clicking **Edit** again to leave edit mode. Edit mode remains active across reloads until switched off; an unsaved introduction draft is retained in the current browser tab. The cross removes a stop after confirmation; its postcards remain archived in R2 but are no longer shown. Stops and the introduction are shared between devices. Stops appear in date order; editing them does not move or alter their saved postcards. A saved postcard counts as completing a stop. The finish opens only after every current stop has a saved postcard, including newly added stops. Its annual recap is not yet designed.

The photo or video appears in a landscape Polaroid-style frame; drag it to reposition it and use the mouse wheel or a two-finger pinch to zoom. Keyboard arrows and +/− also adjust it; click or tap it to replace it. Videos preview muted; use the play button to hear the sound. Photos are limited to 10 MB. Videos over 10 MB are compressed on the device before saving; this takes at least the length of the video, requires a browser that supports video recording and Web Audio, and may require shortening very long videos. The saved video source is limited to 10 MB.

On supported browsers, the share button opens the device's share sheet and also saves the postcard to the diary, even if the share sheet is cancelled. Video sharing takes two presses: the first prepares the video and the second opens the share sheet. File sharing requires HTTPS (or localhost), and the available actions depend on the device and installed apps. The download button saves to the diary and downloads a PNG for photos or a video file for videos; a download link remains available if the browser blocks it. Video export requires a browser that supports canvas recording and Web Audio. It takes at least the length of the video, includes its audio, and produces MP4 or WebM depending on browser support; keep the page open while it is being prepared. Opening a stop restores its latest postcard for editing, including the original media, text and crop. Older postcards saved before editable data was introduced can only be viewed as images; a new editable postcard can be created without deleting them.

## Cloudflare setup

1. Enable R2 on your Cloudflare account and create a bucket named `simis-running-diary-postcards` (or change `bucket_name` in `wrangler.jsonc`). Keep public access disabled. R2 requires a subscription and may charge for use above the free allowance.
2. In Cloudflare, create an account API token using the **Edit Cloudflare Workers** template, scoped to the account that owns the bucket. Find the account ID in the Cloudflare dashboard.
3. In the GitHub repository, open **Settings > Secrets and variables > Actions** and add repository secrets named `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
4. Push the workflow and project to `main`. GitHub Actions runs tests and builds the site, then deploys it to Cloudflare Workers. Pull requests targeting `main` run checks without deploying. Monitor the first run in the repository's **Actions** tab; Cloudflare may require you to set up a `workers.dev` subdomain first.
5. After the first deployment, install dependencies with `npm install` and log in locally with `npx wrangler login`. Set a strong, unique diary password (8–256 characters; longer is safer) using `npx wrangler secret put DIARY_PASSWORD`. Share it privately with Šimi.
6. Set an independent, randomly generated secret of at least 32 characters using `npx wrangler secret put SESSION_SECRET`. Do not reuse the diary password. Rotating this secret signs out all devices.

The site returns "Diary is not configured" until both Worker secrets are set. These are Cloudflare Worker secrets, separate from the GitHub Actions secrets; do not commit or share their values. Subsequent pushes to `main` deploy automatically and preserve the Worker secrets. Avoid enabling Workers Builds for the same Worker, as that would create a second deployment pipeline. For manual deployment, run `npm run deploy`.

The login rate limiter is approximate and per Cloudflare location; use a high-entropy password. The diary and postcard API are private, but anyone with the password can view, add, and delete postcards. Download important images as backups. Sessions expire after 30 days or when the session secret is changed. All requests run through the Worker for privacy and count towards its request allowance; monitor both Workers and R2 usage.

## Local development

Create a `.dev.vars` file containing `DIARY_PASSWORD="..."` and `SESSION_SECRET="..."` with values meeting the length requirements above. Never commit this file. Run `npm run dev`. Wrangler stores local R2 data separately from the deployed bucket. Run `npm test` for Worker tests.

The earlier prototype's diary entries and finish times remain in the browser's local storage but are not shown or migrated to R2. Only newly saved postcards appear in this version.
