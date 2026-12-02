#!/bin/sh
# Gera config.js em runtime a partir de API_URL (não sobrescreve se vazio) e escapa aspas.
set -eu
if [ -n "${API_URL:-}" ]; then
  safe=$(printf '%s' "$API_URL" | sed 's/[\\"]/\\&/g')
  printf 'window.__APP_CONFIG__ = { apiUrl: "%s" };\n' "$safe" > /usr/share/nginx/html/config.js
fi
