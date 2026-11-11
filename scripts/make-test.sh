#!/usr/bin/env bash
# Builds test.html: same page, but three.js loads from node_modules and Google Fonts are dropped,
# so it renders offline (headless browsers, sandboxes).
cd "$(dirname "$0")/.."
sed 's#https://cdn.jsdelivr.net/npm/three@0.160.0/#/node_modules/three/#g' index.html \
  | sed '/fonts.googleapis.com\/css2/d; /preconnect/d' > test.html
echo "wrote test.html"
