// Show-level podcast metadata. Edit this file to brand your feed.
// These values flow into:
//   - /podcast/feed.xml  (channel-level iTunes tags)
//   - /podcast/index.astro (the landing page)
//   - <title>/<meta description> tags
//
// When you change these, no rebuild of episodes is needed — just redeploy.

export const SHOW = {
	// Required
	title: "Your Podcast Title",
	author: "Your Name",
	email: "you@example.com",
	description:
		"One or two sentences on what the show is about. Shows up in Apple, Spotify, Overcast, etc.",

	// iTunes category — see https://podcasters.apple.com/support/1691-apple-podcasts-categories
	// Pick one primary category. Subcategories are nested under it in the feed;
	// put as many as are relevant (usually 1–2).
	category: "Technology",
	subcategories: [] as string[],

	// Defaults
	language: "en",
	copyright: `© ${new Date().getFullYear()}`,
	explicit: false,
	type: "episodic" as "episodic" | "serial",

	// Used to build <guid> values in the feed. Change this ONCE before you
	// submit to Apple/Spotify — after that, changing it would un-link existing
	// subscribers from their listen history.
	guidPrefix: "podcast",
};
