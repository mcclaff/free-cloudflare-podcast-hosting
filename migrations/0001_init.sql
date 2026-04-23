-- Initial schema for the podcast-analytics D1 database.
-- Apply with: npm run db:migrate

-- One row per download request. Use this to count plays per episode,
-- segment by country, and track which apps are pulling the feed.
CREATE TABLE IF NOT EXISTS downloads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  episode TEXT NOT NULL,
  timestamp INTEGER NOT NULL,  -- Unix seconds
  country TEXT,                -- ISO-3166-1 alpha-2 from Cloudflare
  user_agent TEXT
);

CREATE INDEX IF NOT EXISTS idx_downloads_episode ON downloads(episode);
CREATE INDEX IF NOT EXISTS idx_downloads_timestamp ON downloads(timestamp);

-- Optional: use this if you later add a cron pipeline that publishes episodes
-- automatically (transcribe → generate artwork → upload → add to feed).
-- Safe to leave empty if you're publishing manually.
CREATE TABLE IF NOT EXISTS pipeline_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  timestamp TEXT NOT NULL,
  episode TEXT,
  status TEXT NOT NULL,
  duration_seconds INTEGER,
  error TEXT
);

CREATE INDEX IF NOT EXISTS idx_pipeline_timestamp ON pipeline_runs(timestamp);
