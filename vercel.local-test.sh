#!/usr/bin/env bash
# Simulasi penuh struktur Vercel di lokal: public/ + api/proxy.js
cd "$(dirname "$0")"
[ -f localproxy/config.env ] && { source ./localproxy/config.env; export MECUTI_API_KEY="$KEY"; }
export MECUTI_ENDPOINT="${TARGET:-https://mecutinai.com/api/v1/chat/completions}"
export MECUTI_UA="${UA:-opencode/1.0.0}"
echo "API key di-set: $([ -n "$MECUTI_API_KEY" ] && echo ya || echo TIDAK)"
exec npx --yes vercel@latest dev --listen 3000
