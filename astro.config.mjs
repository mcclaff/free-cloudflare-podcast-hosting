// @ts-check
import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import cloudflare from "@astrojs/cloudflare";

// Change `site` to your production URL before deploy.
export default defineConfig({
	site: "https://example.com",
	prefetch: {
		defaultStrategy: "viewport",
	},
	integrations: [mdx(), sitemap()],
	adapter: cloudflare({
		imageService: "compile",
		platformProxy: {
			enabled: true,
		},
	}),
});
