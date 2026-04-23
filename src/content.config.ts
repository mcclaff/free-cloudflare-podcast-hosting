import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";

// Content collection for podcast episodes. Each episode is a Markdown file in
// ./src/content/episodes/ — the frontmatter fields below describe the episode,
// the Markdown body becomes the show-notes HTML in the feed and on the detail page.
//
// Keep `r2Key` in sync with the filename you uploaded to R2. Example: if you
// uploaded ep1.mp3 to the bucket, r2Key should be "ep1.mp3". The download proxy
// at /podcast/download/[episode].mp3 reads this key straight from the URL.
const episodes = defineCollection({
	loader: glob({ pattern: "*.md", base: "./src/content/episodes" }),
	schema: z.object({
		episode: z.number(),
		season: z.number().default(1),
		title: z.string(),
		guest: z.string().optional(),
		pubDate: z.coerce.date(),
		duration: z.string(), // human-readable, e.g. "00:45:18"
		durationSeconds: z.number(), // integer, used by <itunes:duration>
		filesize: z.number(), // bytes — MUST match the R2 object exactly
		explicit: z.boolean().default(false),
		r2Key: z.string(), // filename in R2, e.g. "ep1.mp3"
		hasChapters: z.boolean().default(false),
		excerpt: z.string().optional(),
		draft: z.boolean().default(false),
	}),
});

export const collections = { episodes };
