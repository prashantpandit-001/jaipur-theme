#!/bin/bash
# Builds the theme zip for submission: dist/jaipur-<version>.zip
#
# - Includes only the theme folders, so repository docs, tools and OS files stay out.
# - In the packaged copy only, removes preset values for settings that no longer exist in
#   config/settings_schema.json. The repository's settings_data.json is not changed.
#
# Run from anywhere: bash scripts/package.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
FOLDERS=(assets blocks config layout listings locales sections snippets templates)
VERSION="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))[0]["theme_version"])' "$ROOT/config/settings_schema.json")"
STAGE="$(mktemp -d)"
OUT="$ROOT/dist/jaipur-$VERSION.zip"
trap 'rm -rf "$STAGE"' EXIT

for folder in "${FOLDERS[@]}"; do
  cp -R "$ROOT/$folder" "$STAGE/$folder"
done
find "$STAGE" \( -name '.DS_Store' -o -name '._*' \) -delete

python3 - "$STAGE/config" <<'PY'
import json, re, sys
config = sys.argv[1]
schema = json.load(open(f'{config}/settings_schema.json', encoding='utf-8'))
known = {s['id'] for group in schema for s in group.get('settings', []) if 'id' in s}
path = f'{config}/settings_data.json'
text = open(path, encoding='utf-8').read()
match = re.match(r'\s*/\*.*?\*/\s*', text, re.S)
header = match.group(0) if match else ''
data = json.loads(text[len(header):])
kept_extra = {'sections', 'blocks', 'content_for_index'}
for name, preset in data.get('presets', {}).items():
    stale = sorted(k for k in preset if k not in known and k not in kept_extra)
    for key in stale:
        del preset[key]
    print(f'{name}: removed {", ".join(stale) if stale else "nothing"}')
if isinstance(data.get('current'), dict):
    for key in [k for k in data['current'] if k not in known and k not in kept_extra]:
        del data['current'][key]
open(path, 'w', encoding='utf-8').write(header + json.dumps(data, indent=2, ensure_ascii=False) + '\n')
PY

mkdir -p "$ROOT/dist"
rm -f "$OUT"
(cd "$STAGE" && zip -qr -X "$OUT" "${FOLDERS[@]}")
echo "Wrote $OUT ($(du -h "$OUT" | cut -f1), $(unzip -Z1 "$OUT" | grep -vc '/$') files)"
