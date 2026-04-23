import type { APIContext } from "astro";

// Download proxy — streams MP3 from R2, logs each hit to D1.
//
// Runs on every request (no prerender) so downloads get counted.
// Supports HTTP Range for mid-file seeking / resume in podcast apps.
//
// URL pattern:  /podcast/download/<r2Key>
//   where <r2Key> is the filename in your R2 bucket (e.g. "ep1.mp3").
// The regex below accepts URL-safe episode slugs — feel free to tighten
// (e.g. `^ep\d+$`) if you name your objects predictably.

export const prerender = false;

export async function GET(context: APIContext): Promise<Response> {
	const episode = context.params.episode;
	if (!episode || !/^[a-z0-9-]+$/i.test(episode)) {
		return new Response("Not found", { status: 404 });
	}
	const key = `${episode}.mp3`;

	const env = context.locals.runtime?.env;
	if (!env?.PODCAST) {
		return new Response("R2 binding unavailable", { status: 503 });
	}

	const range = context.request.headers.get("range");
	const r2Opts: R2GetOptions = {};
	if (range) {
		const m = /^bytes=(\d+)-(\d*)$/.exec(range);
		if (m) {
			const start = Number(m[1]);
			const end = m[2] ? Number(m[2]) : undefined;
			r2Opts.range =
				end !== undefined
					? { offset: start, length: end - start + 1 }
					: { offset: start };
		}
	}

	const obj = await env.PODCAST.get(key, r2Opts);
	if (!obj) {
		return new Response("Episode not found", { status: 404 });
	}

	// Fire-and-forget: log the download. Do NOT block the response.
	if (env.DOWNLOADS_DB) {
		const cf = (context.request as unknown as { cf?: { country?: string } })
			.cf;
		const country = cf?.country ?? null;
		const ua = context.request.headers.get("user-agent") ?? null;
		const ts = Math.floor(Date.now() / 1000);
		const ctx = context.locals.runtime?.ctx;
		const promise = env.DOWNLOADS_DB.prepare(
			"INSERT INTO downloads (episode, timestamp, country, user_agent) VALUES (?, ?, ?, ?)",
		)
			.bind(episode, ts, country, ua)
			.run()
			.catch((err: unknown) => {
				console.error("D1 log failed", err);
			});
		if (ctx?.waitUntil) ctx.waitUntil(promise);
	}

	const headers = new Headers();
	headers.set("Content-Type", "audio/mpeg");
	headers.set("Accept-Ranges", "bytes");
	headers.set("Cache-Control", "public, max-age=3600");
	if (obj.size) {
		headers.set("Content-Length", String(obj.size));
	}
	if (r2Opts.range && obj.range) {
		const r = obj.range as { offset: number; length: number };
		const total = (obj as unknown as { size: number }).size;
		const start = r.offset;
		const end = r.offset + r.length - 1;
		headers.set("Content-Range", `bytes ${start}-${end}/${total}`);
		return new Response(obj.body as ReadableStream, { status: 206, headers });
	}

	return new Response(obj.body as ReadableStream, { status: 200, headers });
}

export async function HEAD(context: APIContext): Promise<Response> {
	const episode = context.params.episode;
	if (!episode || !/^[a-z0-9-]+$/i.test(episode)) {
		return new Response(null, { status: 404 });
	}
	const env = context.locals.runtime?.env;
	if (!env?.PODCAST) {
		return new Response(null, { status: 503 });
	}
	const head = await env.PODCAST.head(`${episode}.mp3`);
	if (!head) return new Response(null, { status: 404 });
	const headers = new Headers();
	headers.set("Content-Type", "audio/mpeg");
	headers.set("Accept-Ranges", "bytes");
	headers.set("Content-Length", String(head.size));
	return new Response(null, { status: 200, headers });
}
