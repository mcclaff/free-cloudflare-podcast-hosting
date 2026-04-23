# free-cloudflare-podcast-hosting

Self-host your podcast on Cloudflare for around $0/month. Own your RSS feed, own your download analytics, no vendor lock-in.

Built with Astro + Cloudflare Workers + R2 + D1.

## Why

Most podcast hosts charge $15–60/month for what amounts to:

1. A bucket to hold MP3s
2. A generated RSS feed
3. A download counter

Cloudflare gives you all three for free on their standard tier, and your feed lives on your own domain forever. You walk away with no feed migration to deal with next time.

**Typical monthly cost for a show doing 10,000 downloads/mo:** $0.00 (under every free-tier limit).

## What you get

- **Self-hosted RSS feed** at `/podcast/feed.xml` — iTunes-compliant, Podcasting 2.0 chapter support, validated against [castfeedvalidator.com](https://castfeedvalidator.com).
- **R2-backed MP3 storage** with a download proxy that supports HTTP Range requests (seeking + resume work in every podcast app).
- **D1-backed download analytics** — every play is logged with timestamp, country, and user-agent. Query it from the CLI or build a dashboard.
- **Astro pages** — a simple landing page, episode list, and per-episode detail page with a native `<audio>` player. Restyle or rip it out and replace.
- **Content-collection schema** — episodes are plain Markdown files with typed frontmatter. Show notes are Markdown, rendered into `<content:encoded>` for Apple Podcasts.

## Architecture

```
                                                  ┌───────────┐
Apple / Spotify / Overcast ──── GET feed.xml ──── │           │
                                                  │           │
Podcast app ─────────────── GET /download/ep1.mp3 │ Cloudflare│── R2 (MP3s + cover)
                                                  │  Worker   │
                                                  │ (Astro)   │
Browser ───────────────────── GET /podcast/ ───── │           │── D1 (download log)
                                                  └───────────┘
```

One worker. Reads MP3s from R2. Logs every download to D1. Serves the HTML, RSS, and audio.

## Prerequisites

- **Node 22+** (for local dev and build)
- **A Cloudflare account** (free tier is fine)
- **A domain** you can point at Cloudflare. If it's not already on Cloudflare, change the nameservers first.
- **~20 minutes** for initial setup.

## Quick start

### 1. Clone and install

```bash
git clone https://github.com/<you>/free-cloudflare-podcast-hosting.git my-podcast
cd my-podcast
npm install
```

### 2. Create a Cloudflare API token

Go to https://dash.cloudflare.com/profile/api-tokens → **Create Token** → **Custom token**.

Permissions:

- Account · **D1** · Edit
- Account · **Workers R2 Storage** · Edit
- Account · **Workers Scripts** · Edit
- Account · **Account Settings** · Read
- User · **User Details** · Read

Copy the token once — Cloudflare only shows it to you once.

Then:

```bash
cp .env.example .env
# open .env and paste the token
```

`.env` is gitignored. The `with-env.sh` helper loads it before every wrangler command so this token is scoped to this project.

### 3. Configure your show

Edit **`src/podcast.config.ts`**:

```ts
export const SHOW = {
  title: "Your Podcast Title",
  author: "Your Name",
  email: "you@example.com",
  description: "One or two sentences on what the show is about.",
  category: "Technology",
  subcategories: ["Tech News"],
  // ...
};
```

Edit **`astro.config.mjs`** and change the `site` URL to your production domain.

Copy the wrangler config:

```bash
cp wrangler.example.jsonc wrangler.json
```

Then edit `wrangler.json` — change `name` and `bucket_name` to something unique (e.g. `name: "my-podcast"`, `bucket_name: "my-podcast-audio"`).

### 4. Create the R2 bucket

```bash
npx wrangler r2 bucket create my-podcast-audio
```

(Replace `my-podcast-audio` with whatever you put in `wrangler.json`.)

### 5. Create the D1 database

```bash
npm run db:create
```

Wrangler prints a JSON block with `database_id`. Copy that UUID into `wrangler.json` → `d1_databases[0].database_id`, replacing the placeholder.

Then apply the schema:

```bash
npm run db:migrate
```

### 6. Add your first episode

1. Drop your MP3 into `./podcast-assets/` as `ep1.mp3` (any URL-safe name works — just keep it consistent).
2. Drop your cover art into `./podcast-assets/cover.jpg` AND into `./public/podcast/cover.jpg` (1400×1400 JPEG, RGB, under 500KB — Apple will reject larger).
3. Upload to R2:

   ```bash
   npm run upload-r2
   ```

4. Create `src/content/episodes/my-first-episode.md` (see `example-episode.md` for the schema). Key fields:

   ```yaml
   ---
   episode: 1
   title: "Pilot: how this show came to be"
   pubDate: 2026-01-15T09:00:00+00:00
   durationSeconds: 1938    # required — used by <itunes:duration>
   filesize: 31457280       # required — must match R2 object size exactly
   r2Key: "ep1.mp3"         # the filename you uploaded to R2
   hasChapters: false
   excerpt: "Short summary shown in podcast apps."
   ---
   ```

   Markdown body becomes the show notes.

### 7. Deploy

```bash
npm run deploy
```

This builds Astro, then deploys the worker to Cloudflare. Your feed is now live at `https://<worker-name>.<your-account>.workers.dev/podcast/feed.xml`.

### 8. Add your custom domain

In Cloudflare dashboard: **Workers & Pages** → your worker → **Settings** → **Domains & Routes** → **Add** → **Custom Domain**.

Add your root domain (`yoursite.com`) and `www.yoursite.com`. Cloudflare provisions the SSL cert and sets up routing automatically.

> **Heads up:** if your root domain currently has an A record pointing to another host (WordPress, Bluehost, Squarespace), you'll need to delete that A record first. Cloudflare won't add the custom domain while another destination is live.

### 9. Submit to Apple + Spotify

- **Apple Podcasts Connect:** https://podcastsconnect.apple.com/ → **+ New Show** → **Add a show with an RSS feed** → paste `https://yoursite.com/podcast/feed.xml`.
- **Spotify for Podcasters:** https://podcasters.spotify.com/ → **Get Started** → choose RSS feed → paste the same URL.

Both platforms email a verification code (sent to the email in your `SHOW.email`). Paste it in to verify ownership.

Approval takes anywhere from a few hours (Spotify) to a few days (Apple).

## Adding episodes

For each new episode:

1. Drop the MP3 into `./podcast-assets/` with a predictable name (`ep2.mp3`).
2. `npm run upload-r2`
3. Create `src/content/episodes/<slug>.md` with correct `filesize`, `durationSeconds`, and `r2Key`.
4. `npm run deploy`

Apple + Spotify re-pull your feed every few hours and pick up the new episode automatically.

### Getting `filesize` and `durationSeconds`

```bash
# filesize (bytes)
stat -f%z podcast-assets/ep2.mp3

# duration (seconds) — requires ffmpeg
ffprobe -i podcast-assets/ep2.mp3 -show_entries format=duration -v quiet -of csv="p=0"
```

## Adding chapters (Podcasting 2.0)

Overcast, Pocket Casts, Fountain, and others support clickable chapter markers via [Podcasting 2.0 JSON chapters](https://github.com/Podcastindex-org/podcast-namespace/blob/main/chapters/jsonChapters.md).

1. Create `public/podcast/chapters/ep2.json`:

   ```json
   {
     "version": "1.2.0",
     "chapters": [
       { "title": "Intro", "startTime": 0 },
       { "title": "The main topic", "startTime": 120 },
       { "title": "Outro", "startTime": 1800 }
     ]
   }
   ```

2. Set `hasChapters: true` in the episode's frontmatter.
3. Redeploy.

The feed's `<podcast:chapters>` tag will point supporting apps at the JSON URL.

## Analytics

Every download gets logged to D1. Query it:

```bash
# total downloads
npm run db:query -- "SELECT COUNT(*) FROM downloads"

# per-episode totals
npm run db:query -- "SELECT episode, COUNT(*) as hits FROM downloads GROUP BY episode ORDER BY hits DESC"

# downloads by country (last 30 days)
npm run db:query -- "SELECT country, COUNT(*) as hits FROM downloads WHERE timestamp > strftime('%s', 'now', '-30 days') GROUP BY country ORDER BY hits DESC"

# recent activity
npm run db:query -- "SELECT episode, country, datetime(timestamp, 'unixepoch') as at FROM downloads ORDER BY timestamp DESC LIMIT 20"
```

You can also query from the Cloudflare dashboard (**D1** → your database → **Console**).

## Migrating from another host

If you're moving from another podcast host:

1. **Download all your MP3s** from your current host (usually a bulk download option in the dashboard, or scrape the URLs out of your current RSS feed).
2. **Put them in `./podcast-assets/`** with whatever naming convention you want (`ep1.mp3`, `ep2.mp3`, …).
3. **Create a Markdown file per episode** in `src/content/episodes/` — copy titles, pub dates, durations, and show notes from your current feed.
4. **`npm run upload-r2` + `npm run deploy`**.
5. **Validate** your feed at [castfeedvalidator.com](https://castfeedvalidator.com).
6. **Submit the new feed URL** to your hosts:
   - **Apple Podcasts Connect** → your show → **Settings** → **RSS Feed** → update URL.
   - **Spotify for Podcasters** → your show → **Settings** → **Availability** → **Edit** → update RSS feed URL.

Both platforms preserve your show page, existing subscribers, and review count — they just start pulling episodes from your new feed. Historical download counts stay on the old platform; new downloads flow into your D1 table.

Once the new feed is live on both platforms, cancel your old host.

## Customizing

- **Branding / colors / fonts** — edit `src/styles/global.css`. The CSS variables at the top control the whole palette.
- **Nav, header, footer** — `src/layouts/BaseLayout.astro`.
- **Episode list layout** — `src/pages/podcast/index.astro`.
- **Episode detail page** — `src/pages/podcast/[episode].astro`.
- **Home page** — `src/pages/index.astro`.
- **Extra pages** (about, contact, etc.) — drop new `.astro` or `.md` files in `src/pages/`.

The RSS feed and download proxy are independent of the layout — you can rewrite the whole UI without touching them.

## Known limitations

- **No built-in web player.** Uses the browser's native `<audio controls>`. If you want scrubbing with waveform, custom skins, or playlist support, swap in something like Plyr or Wavesurfer.
- **No auto-transcription.** Transcribing episodes (for SEO and accessibility) is a separate add-on — Whisper + Workers AI is a natural next step.
- **No dashboard UI for analytics.** You query D1 from the CLI or the Cloudflare dashboard. A protected `/dashboard` page is straightforward to add — it's on the roadmap.
- **`filesize` must match R2 exactly.** Apple's validator rejects feeds where `<enclosure length>` doesn't match the actual byte count. If you re-encode an episode, re-measure and update.
- **Draft episodes** (`draft: true` in frontmatter) are excluded from the feed and pages. Same mechanism for scheduling: set `pubDate` to the future — the episode is still indexed, but sort it however you want client-side.

## Roadmap ideas

- `/dashboard` — password-protected analytics page that reads D1 and renders charts.
- Whisper auto-transcription pipeline — cron job reads new episodes, transcribes them, writes transcripts to R2, links from episode pages.
- AI-generated show notes from a transcript (good first draft).
- Cron-triggered RSS cache invalidation when a new episode is added.
- Sitemap pings.

## Free-tier limits (current as of 2026)

Rough capacity on Cloudflare's free tiers:

| Resource | Free tier | What it limits |
| --- | --- | --- |
| Workers requests | 100,000 / day | Every feed hit + every download counts as 1 |
| R2 Class A ops | 1,000,000 / month | Uploads |
| R2 Class B ops | 10,000,000 / month | Downloads (roughly: downloads × ~2 due to Range requests) |
| R2 storage | 10 GB | ~100 hours of MP3 at 128 kbps |
| R2 egress | **unlimited** | — |
| D1 rows read | 5M / day | Analytics queries |
| D1 rows written | 100K / day | Download logs |

You'll run out of one of these before you run out of money — and when you do, the paid tier is still cheaper than any podcast host.

## License

MIT. See [LICENSE](./LICENSE).

## Credits

Built out of a real migration from a podcast host to Cloudflare. If this saves you a subscription, [let me know](https://github.com/mcclaff).
