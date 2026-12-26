#!/bin/sh
# Makes the smaller copies of the large screenshots that srcSet offers (src/lib/projects.ts).
# Run it again after replacing one. Needs cwebp (brew install webp).
set -e
cd "$(dirname "$0")/../public/images"
for shot in kibako/ai kibako/people kibako/shelf kibako/study kibako/recipes \
  stress-alpha/cockpit-preview stress-alpha/screener-preview stress-alpha/memo-preview \
  pokebastion/combat pokebastion/prep pokebastion/draft; do
  for width in 900 1200; do
    cwebp -quiet -q 88 -m 6 -sharp_yuv -resize $width 0 "$shot.webp" -o "$shot-$width.webp"
  done
done
