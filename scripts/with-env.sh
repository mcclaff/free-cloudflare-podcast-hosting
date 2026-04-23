#!/bin/sh
# Loads variables from a project-local .env file before running the given command.
# Keeps your Cloudflare API token scoped to this project — it won't clobber a
# CLOUDFLARE_API_TOKEN that may exist in your shell for other projects.
#
# Usage (from package.json):
#   "deploy": "astro build && sh scripts/with-env.sh wrangler deploy"
set -e
if [ -f .env ]; then
  set -a
  . ./.env
  set +a
fi
exec "$@"
