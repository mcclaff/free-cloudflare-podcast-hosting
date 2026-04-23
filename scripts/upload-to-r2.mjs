#!/usr/bin/env node
// Uploads every MP3 / image / JSON in ./podcast-assets/ to your R2 bucket.
// Bucket name is read from wrangler.json (the first entry in r2_buckets).
//
// Idempotent-ish: `wrangler r2 object put` overwrites the key if it already exists,
// so re-running replaces the previous version. If you want to stop uploading a
// file, just delete it from ./podcast-assets/ — this script only uploads what's there.
//
// Usage: npm run upload-r2
import { execSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const ASSETS_DIR = join(ROOT, "podcast-assets");
const WRANGLER_PATH = join(ROOT, "wrangler.json");

function readBucketName() {
	let raw;
	try {
		raw = readFileSync(WRANGLER_PATH, "utf8");
	} catch {
		console.error(`Could not read ${WRANGLER_PATH}.`);
		console.error(
			"Copy wrangler.example.jsonc → wrangler.json and fill in your bucket name first.",
		);
		process.exit(1);
	}
	// Strip JSONC-style comments so JSON.parse works.
	const stripped = raw
		.replace(/\/\*[\s\S]*?\*\//g, "")
		.replace(/^\s*\/\/.*$/gm, "");
	const cfg = JSON.parse(stripped);
	const bucket = cfg.r2_buckets?.[0]?.bucket_name;
	if (!bucket) {
		console.error("No r2_buckets[0].bucket_name found in wrangler.json");
		process.exit(1);
	}
	return bucket;
}

const BUCKET = readBucketName();

const files = readdirSync(ASSETS_DIR)
	.filter((f) => /\.(mp3|m4a|png|jpg|jpeg|json)$/i.test(f))
	.filter((f) => !f.startsWith("."))
	.map((f) => {
		const src = join(ASSETS_DIR, f);
		const { size } = statSync(src);
		return { key: f, src, size };
	});

if (files.length === 0) {
	console.error(`No uploadable files found in ${ASSETS_DIR}`);
	console.error(
		"Drop your MP3s + cover image into ./podcast-assets/ and try again.",
	);
	process.exit(1);
}

console.log(`Uploading ${files.length} files to R2 bucket '${BUCKET}'...\n`);

for (const f of files) {
	const mb = (f.size / 1024 / 1024).toFixed(2);
	process.stdout.write(`  ⬆ ${f.key} (${mb} MB) ... `);
	try {
		const ext = f.key.toLowerCase().split(".").pop();
		const ct =
			ext === "mp3"
				? "audio/mpeg"
				: ext === "m4a"
					? "audio/mp4"
					: ext === "png"
						? "image/png"
						: ext === "jpg" || ext === "jpeg"
							? "image/jpeg"
							: ext === "json"
								? "application/json"
								: "application/octet-stream";
		execSync(
			`npx wrangler r2 object put ${BUCKET}/${f.key} --file="${f.src}" --content-type="${ct}" --remote`,
			{ stdio: "pipe" },
		);
		console.log("done");
	} catch (e) {
		console.log("FAILED");
		console.error(e?.stderr?.toString() ?? e?.message ?? e);
		process.exit(1);
	}
}

console.log("\nAll uploads complete.");
