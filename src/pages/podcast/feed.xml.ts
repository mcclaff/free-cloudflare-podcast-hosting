import type { APIContext } from "astro";
import { getCollection } from "astro:content";
import { marked } from "marked";
import { SHOW } from "../../podcast.config";

// Podcast RSS feed — iTunes + Podcasting 2.0 (podcast:chapters) compliant.
// Clients pull this URL to populate Apple Podcasts, Spotify, Overcast, etc.
// Validate with https://castfeedvalidator.com before submitting to directories.

function esc(s: string): string {
	return s
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&apos;");
}

function cdata(s: string): string {
	return `<![CDATA[${s.replace(/]]>/g, "]]]]><![CDATA[>")}]]>`;
}

function rfc2822(date: Date): string {
	return date.toUTCString().replace("GMT", "+0000");
}

export async function GET(context: APIContext): Promise<Response> {
	const site = context.site?.toString().replace(/\/$/, "") ?? "";
	const feedUrl = `${site}/podcast/feed.xml`;
	const coverUrl = `${site}/podcast/cover.jpg`;

	const episodes = (
		await getCollection("episodes", ({ data }) => !data.draft)
	).sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());

	const items = episodes
		.map((ep) => {
			const d = ep.data;
			const link = `${site}/podcast/${ep.id}`;
			const mp3 = `${site}/podcast/download/${d.r2Key}`;
			const chaptersTag = d.hasChapters
				? `      <podcast:chapters url="${site}/podcast/chapters/${d.r2Key.replace(/\.(mp3|m4a)$/, "")}.json" type="application/json+chapters" />\n`
				: "";
			const description = d.excerpt ?? "";
			const htmlBody = marked.parse(ep.body ?? "", { async: false }) as string;
			return `    <item>
      <title>${esc(d.title)}</title>
      <link>${link}</link>
      <guid isPermaLink="false">${esc(SHOW.guidPrefix)}-ep${d.episode}-${ep.id}</guid>
      <pubDate>${rfc2822(d.pubDate)}</pubDate>
      <description>${cdata(description)}</description>
      <content:encoded>${cdata(htmlBody)}</content:encoded>
      <itunes:summary>${cdata(description)}</itunes:summary>
      <itunes:author>${esc(SHOW.author)}</itunes:author>
      <enclosure url="${mp3}" length="${d.filesize}" type="audio/mpeg" />
      <itunes:duration>${d.durationSeconds}</itunes:duration>
      <itunes:episodeType>full</itunes:episodeType>
      <itunes:explicit>${d.explicit ? "true" : "false"}</itunes:explicit>
      <itunes:image href="${coverUrl}" />
${chaptersTag}    </item>`;
		})
		.join("\n");

	const lastBuild = rfc2822(new Date());

	const categoryBlocks =
		SHOW.subcategories.length === 0
			? `<itunes:category text="${esc(SHOW.category)}" />`
			: SHOW.subcategories
					.map(
						(c) =>
							`<itunes:category text="${esc(SHOW.category)}"><itunes:category text="${esc(c)}" /></itunes:category>`,
					)
					.join("\n    ");

	const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"
     xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd"
     xmlns:podcast="https://podcastindex.org/namespace/1.0"
     xmlns:atom="http://www.w3.org/2005/Atom"
     xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <atom:link href="${feedUrl}" rel="self" type="application/rss+xml" />
    <title>${esc(SHOW.title)}</title>
    <link>${site}/</link>
    <description>${esc(SHOW.description)}</description>
    <language>${SHOW.language}</language>
    <copyright>${esc(SHOW.copyright)}</copyright>
    <lastBuildDate>${lastBuild}</lastBuildDate>
    <itunes:author>${esc(SHOW.author)}</itunes:author>
    <itunes:summary>${esc(SHOW.description)}</itunes:summary>
    <itunes:owner>
      <itunes:name>${esc(SHOW.author)}</itunes:name>
      <itunes:email>${SHOW.email}</itunes:email>
    </itunes:owner>
    <itunes:image href="${coverUrl}" />
    ${categoryBlocks}
    <itunes:explicit>${SHOW.explicit ? "true" : "false"}</itunes:explicit>
    <itunes:type>${SHOW.type}</itunes:type>
    <itunes:new-feed-url>${feedUrl}</itunes:new-feed-url>
${items}
  </channel>
</rss>
`;

	return new Response(xml, {
		headers: {
			"Content-Type": "application/rss+xml; charset=utf-8",
			"Cache-Control": "public, max-age=600",
		},
	});
}
