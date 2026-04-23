# podcast-assets/

Stage your podcast media here before uploading to R2.

**Drop into this folder:**

- `cover.jpg` (or `cover.png`) — 1400×1400 to 3000×3000, square, under 500KB, RGB (not CMYK). This is the show artwork that Apple and Spotify display.
- `ep1.mp3`, `ep2.mp3`, … — one file per episode. Apple recommends MP3 at 64–128 kbps mono or stereo. Keep filenames predictable — whatever name you use here becomes the R2 key, which is what goes in each episode's `r2Key` frontmatter.
- `ep1.chapters.json`, `ep2.chapters.json`, … — optional [Podcasting 2.0 chapters](https://github.com/Podcastindex-org/podcast-namespace/blob/main/chapters/jsonChapters.md). Only include for episodes whose frontmatter has `hasChapters: true`.

**Then run:**

```bash
npm run upload-r2
```

This uploads every MP3 / image / JSON in this folder to your R2 bucket (bucket name is read from `wrangler.json`). Re-run any time you add new episodes.

**Cover image too?** Also copy `cover.jpg` into `../public/podcast/cover.jpg` so the website and RSS feed can point at a fast static URL instead of the R2 download proxy. (The RSS validator prefers an Apple-friendly square JPEG under 500KB — compress with `sips` or `squoosh` if yours is larger.)

---

This folder is gitignored for `*.mp3`, `*.m4a`, `cover.*`, and `*.chapters.json` — the big binaries live in R2, not in git.
