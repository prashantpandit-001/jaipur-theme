#!/usr/bin/env python3
"""Builds docs/sections.md and docs/theme-settings.md from the theme's schemas.

Labels, info text and options come from locales/en.default.schema.json, so the
reference always matches what merchants see in the theme editor.
Run from the repository root: python3 scripts/build-docs.py
"""
import glob
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOCALE = json.load(open(os.path.join(ROOT, 'locales/en.default.schema.json'), encoding='utf-8'))


def tr(value):
    """Resolves a t: key to its English text."""
    if value is None:
        return ''
    if not isinstance(value, str) or not value.startswith('t:'):
        return value
    node = LOCALE
    for part in value[2:].split('.'):
        if not isinstance(node, dict) or part not in node:
            return value
        node = node[part]
    return node if isinstance(node, str) else value


def clean(text):
    return re.sub(r'\s+', ' ', str(text)).replace('|', '\\|').strip()


def settings_table(settings, out):
    rows = []
    for st in settings:
        kind = st.get('type')
        if kind == 'header':
            rows.append(f"| **{clean(tr(st.get('content')))}** | | |")
            continue
        if kind == 'paragraph':
            continue
        if kind == 'color_scheme_group':
            roles = ', '.join(clean(tr(d.get('label', d.get('id')))) for d in st.get('definition', []) if d.get('type') != 'header')
            rows.append(f'| Color schemes | Each scheme sets these colors, and sections pick a scheme. | {roles} |')
            continue
        label = clean(tr(st.get('label', st.get('id', ''))))
        info = clean(tr(st.get('info', '')))
        detail = []
        if st.get('options'):
            detail.append('Options: ' + ', '.join(clean(tr(o['label'])) for o in st['options']))
        if kind == 'range':
            unit = clean(tr(st.get('unit', '')))
            detail.append(f"{st['min']} to {st['max']}{unit}")
        if 'default' in st and kind not in ('richtext', 'inline_richtext', 'html', 'liquid'):
            default = tr(st['default'])
            for o in st.get('options', []):
                if o['value'] == default:
                    default = clean(tr(o['label']))
            if kind == 'font_picker':
                default = ' '.join(w.capitalize() for w in str(default).rsplit('_', 1)[0].split('_'))
            if isinstance(default, bool):
                default = 'On' if default else 'Off'
            detail.append(f'Default: {clean(default)}')
        if st.get('visible_if'):
            detail.append('Shown only when it applies')
        detail = [d.rstrip('.') for d in detail]
        rows.append(f"| {label} | {info} | {'. '.join(detail)} |")
    if rows:
        out.append('| Setting | What it does | Values |')
        out.append('|---|---|---|')
        out.extend(rows)
        out.append('')


def schema_of(path):
    text = open(path, encoding='utf-8').read()
    match = re.search(r'{%-?\s*schema\s*-?%}(.*?){%-?\s*endschema\s*-?%}', text, re.S)
    return json.loads(match.group(1)) if match else None


def build_sections():
    out = ['# Sections and blocks', '',
           'Generated from the theme code by `scripts/build-docs.py`. Do not edit by hand.', '']
    entries = []
    for path in sorted(glob.glob(os.path.join(ROOT, 'sections/*.liquid'))):
        schema = schema_of(path)
        # Sections with nothing to set are only loaded by scripts (cards, quick view, suggestions).
        if not schema or not (schema.get('settings') or schema.get('blocks') or schema.get('presets')):
            continue
        name = clean(tr(schema.get('name', os.path.basename(path))))
        entries.append((name, os.path.basename(path), schema))
    for name, filename, schema in sorted(entries, key=lambda e: e[0].lower()):
        out.append(f'## {name}')
        out.append('')
        where = []
        if schema.get('presets'):
            where.append('Can be added from **Add section**')
        else:
            where.append('Part of a page template or layout')
        if schema.get('enabled_on'):
            where.append('Available in: ' + ', '.join(schema['enabled_on'].get('templates', []) + schema['enabled_on'].get('groups', [])))
        out.append(f"*{'. '.join(where)}. File: `sections/{filename}`.*")
        out.append('')
        settings_table(schema.get('settings', []), out)
        for block in schema.get('blocks', []):
            if block.get('type') in ('@app', '@theme'):
                out.append('Blocks: ' + ('app blocks' if block['type'] == '@app' else 'theme blocks (heading, text, button, group, custom Liquid)'))
                out.append('')
                continue
            if not block.get('settings') and not block.get('name'):
                continue
            out.append(f"### Block: {clean(tr(block.get('name', block.get('type'))))}")
            out.append('')
            if block.get('settings'):
                settings_table(block['settings'], out)
            else:
                out.append('Settings are set on the block itself in the editor.')
                out.append('')
    blocks = []
    for path in sorted(glob.glob(os.path.join(ROOT, 'blocks/*.liquid'))):
        schema = schema_of(path)
        if schema and schema.get('settings'):
            blocks.append((clean(tr(schema.get('name', os.path.basename(path)))), os.path.basename(path), schema))
    out.append('# Theme blocks')
    out.append('')
    for name, filename, schema in sorted(blocks, key=lambda e: e[0].lower()):
        out.append(f'## {name}')
        out.append('')
        out.append(f'*File: `blocks/{filename}`.*')
        out.append('')
        settings_table(schema['settings'], out)
    return '\n'.join(out).rstrip() + '\n'


def build_settings():
    schema = json.load(open(os.path.join(ROOT, 'config/settings_schema.json'), encoding='utf-8'))
    out = ['# Theme settings', '',
           'Generated from `config/settings_schema.json` by `scripts/build-docs.py`. Do not edit by hand.',
           'Open them in the theme editor under **Theme settings** (the gear icon).', '']
    for group in schema:
        if group.get('name') == 'theme_info':
            continue
        out.append(f"## {clean(tr(group.get('name')))}")
        out.append('')
        settings_table(group.get('settings', []), out)
    return '\n'.join(out).rstrip() + '\n'


if __name__ == '__main__':
    os.makedirs(os.path.join(ROOT, 'docs'), exist_ok=True)
    open(os.path.join(ROOT, 'docs/sections.md'), 'w', encoding='utf-8').write(build_sections())
    open(os.path.join(ROOT, 'docs/theme-settings.md'), 'w', encoding='utf-8').write(build_settings())
    print('docs/sections.md and docs/theme-settings.md written')
