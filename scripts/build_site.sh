#!/usr/bin/env bash
# Assemble the static project page into site/ (published by
# .github/workflows/pages.yml). website/ holds the page; the figures are
# copied from report/figures/ so the report and the page share one copy.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
out="${1:-$root/site}"

rm -rf "$out"
mkdir -p "$out/figures"
cp -R "$root/website/." "$out/"
cp "$root"/report/figures/*.png "$out/figures/"
touch "$out/.nojekyll"

# Fail if the page refers to a local file that is not in the build.
missing=0
while IFS= read -r ref; do
  if [ ! -e "$out/$ref" ]; then
    echo "missing: $ref" >&2
    missing=1
  fi
done < <(grep -oE '(src|href|poster)="[^"#:]+"' "$out/index.html" | sed -E 's/^[a-z]+="//; s/"$//' | sort -u)
[ "$missing" -eq 0 ] || exit 1

echo "Built $out"
