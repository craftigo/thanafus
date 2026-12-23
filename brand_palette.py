"""One-off palette migration: Thanafus 7.0 brand guideline colours for the managing (dashboard) side.

Maps the old dark/purple dashboard palette onto the brand palette:
  Navy #2B388E, Orange Red #EF4E26, Amber #F5A21F, Sky Blue #389AC4, Ink #231F20, White #FFFFFF.
Rule used: accent colours used as *text* become Navy (guideline: small text on white is Navy or Ink);
the same hues used as fills/borders keep their brand hue. Light-theme surfaces become white/near-white,
light-theme inks become Ink/Navy, light borders become a light ink tint.
Dark-theme surfaces are left alone (the dashboard now opens in the light brand theme).
"""
import os, re, json, sys

NAVY = '#2B388E'
NAVY_DK = '#1E2A78'
INK = '#231F20'
MUTED = '#5C5B63'
SUBTLE = '#83828C'
AMBER = '#F5A21F'
AMBER_INK = '#B26A0B'
SKY = '#389AC4'
DANGER = '#EF4E26'
DANGER_INK = '#C13C1B'

# accent hex -> (text replacement, fill replacement)
ACCENT = {
    '#F4A629': (NAVY, AMBER),
    '#F5A623': (NAVY, AMBER),
    '#F5C451': (NAVY, AMBER),
    '#FCE08B': (AMBER_INK, AMBER),
    '#D9A62A': (AMBER_INK, AMBER),
    '#A17419': (AMBER_INK, AMBER),
    '#B45309': (AMBER_INK, AMBER_INK),
    '#38BDF8': (NAVY, SKY),
    '#6CD2F5': (NAVY, SKY),
    '#1D9FD8': (NAVY, NAVY),
    '#25A6CD': (NAVY, SKY),
    '#0B74DE': (NAVY, NAVY),
    '#026DC8': (NAVY, NAVY),
    '#1987F5': (NAVY, NAVY),
    '#1684F2': (NAVY, NAVY),
    '#0284C7': (NAVY, NAVY),
    '#2563EB': (NAVY, NAVY_DK),
    '#C9A7F5': (NAVY, NAVY),
    '#A58DF5': (NAVY, NAVY),
    '#8F6EF5': (NAVY, NAVY),
    '#6C4ED9': (NAVY, NAVY),
    '#4F6BFF': (NAVY, NAVY),
    '#33359B': (NAVY, NAVY),
    '#2E4DFF': (NAVY, NAVY),
    '#1E2A78': (NAVY_DK, NAVY_DK),
    '#E45231': (DANGER_INK, DANGER),
    '#FF4D2E': (DANGER_INK, DANGER),
    '#FF6B4A': (DANGER_INK, DANGER),
    '#E85432': (DANGER_INK, DANGER),
    '#D14727': (DANGER_INK, DANGER),
    '#E5987B': (DANGER_INK, DANGER),
    '#F87171': (DANGER_INK, DANGER),
    '#7FE5A8': (NAVY, NAVY),
    '#34D399': (NAVY, NAVY),
    '#14472B': (NAVY, NAVY),
    '#112017': (NAVY, NAVY),
}

# light-theme surfaces / inks / borders (same replacement whatever the prefix)
SURF = {
    '#EAE6DE': '#F2F4F9',
    '#F3F1EC': '#FFFFFF',
    '#E3E0D9': '#EDEFF5',
    '#E7E4DC': '#EDEFF5',
    '#F7F6F1': '#FFFFFF',
    '#E5E2DC': '#EEF0F6',
    '#DEDBD3': '#EEF0F6',
    '#E1DED7': '#EEF0F6',
    '#E2DDD2': '#E4E7EF',
    '#EFEDE8': '#F4F5F9',
    '#E9E7E2': '#F7F8FC',
    '#E6E4DF': '#F4F5F9',
    '#F2F1EA': '#F7F8FC',
    '#F8F6F2': '#FFFFFF',
    '#F5E8B8': '#FDF1DC',
    '#D7F0E0': '#E7EBF9',
    '#D5CFC2': '#DCDEE7',
    '#DAD5CA': '#DCDEE7',
    '#D8D3C8': '#DCDEE7',
    '#C8C2B5': '#D2D5E0',
    '#CBC5B7': '#D2D5E0',
    '#1C1B1F': INK,
    '#0D0D0D': INK,
    '#111015': INK,
    '#231F20': INK,
    '#454349': '#3A3A40',
    '#525057': '#4A4A52',
    '#5A585E': MUTED,
    '#626066': '#6B6A73',
    '#6C6970': SUBTLE,
    '#7C797F': SUBTLE,
    '#66636B': '#6B6A73',
    '#555259': MUTED,
    '#6B675E': '#6B6A73',
    '#8E8E86': SUBTLE,
    '#121318': INK,
    '#161518': INK,
    '#141219': INK,
    '#131118': INK,
    '#171221': INK,
    '#15111F': INK,
    '#4A3B08': AMBER_INK,
    '#5C3A06': AMBER_INK,
    '#221B09': AMBER_INK,
}

NAMED_TEXT = {
    'slate-400': MUTED, 'zinc-400': MUTED, 'slate-500': '#6B6A73', 'zinc-500': '#6B6A73',
    'slate-300': '#4A4A52', 'zinc-300': '#4A4A52', 'slate-200': '#3A3A40', 'zinc-200': '#3A3A40',
    'slate-100': '#2F3038', 'zinc-100': '#2F3038', 'slate-600': '#4A4A52', 'slate-700': INK,
    'slate-900': INK, 'zinc-900': INK, 'black': INK,
    'emerald-400': NAVY, 'emerald-500': NAVY, 'emerald-300': NAVY, 'emerald-600': NAVY,
    'rose-400': DANGER_INK, 'rose-500': DANGER_INK, 'rose-300': DANGER_INK, 'rose-900': DANGER_INK,
    'rose-200': DANGER_INK, 'red-400': DANGER_INK, 'red-500': DANGER_INK, 'red-600': DANGER_INK,
    'violet-400': NAVY, 'violet-500': NAVY, 'violet-600': NAVY, 'violet-300': NAVY, 'violet-200': NAVY,
    'amber-400': AMBER_INK, 'amber-500': AMBER_INK, 'amber-300': AMBER_INK, 'amber-900': AMBER_INK,
}
NAMED_FILL = {
    'emerald-500': NAVY, 'emerald-600': NAVY, 'emerald-400': NAVY,
    'rose-400': DANGER, 'rose-500': DANGER, 'rose-300': DANGER, 'red-500': DANGER, 'red-600': DANGER,
    'violet-500': NAVY, 'violet-600': NAVY,
    'amber-400': AMBER, 'amber-500': AMBER, 'amber-100': '#FDF1DC',
    'slate-50': '#F2F4F9', 'zinc-50': '#F2F4F9', 'slate-100': '#F2F4F9',
    'slate-200': '#DCDEE7', 'zinc-200': '#DCDEE7', 'slate-300': '#D2D5E0',
}

TOKEN = re.compile(
    r'(?P<pre>(?:[a-z0-9-]+:)*)'
    r'(?P<util>bg|text|border|from|to|via|ring|ring-offset|fill|stroke|divide|outline|decoration|placeholder|accent|caret)'
    r'-(?P<color>\[[^\]]+\]|(?:white|black|slate|zinc|gray|neutral|stone|red|green|blue|amber|emerald|rose|sky|indigo|violet|purple|orange|teal|cyan|lime|yellow|pink|fuchsia)(?:-\d{2,3})?)'
    r'(?P<op>/\[?[0-9.]+\]?)?'
)

TEXT_UTILS = {'text', 'decoration', 'placeholder', 'caret', 'accent'}


def convert_token(m):
    util = m.group('util')
    color = m.group('color')
    op = m.group('op') or ''
    is_text = util in TEXT_UTILS

    if color.startswith('['):
        hexm = re.search(r'#[0-9A-Fa-f]{3,8}', color)
        if not hexm:
            return m.group(0)
        h = hexm.group(0).upper()
        if len(h) == 4:
            h = '#' + ''.join(c * 2 for c in h[1:])
        if h in ACCENT:
            rep = ACCENT[h][0] if is_text else ACCENT[h][1]
        elif h in SURF:
            rep = SURF[h]
        else:
            return m.group(0)
        return f"{m.group('pre')}{util}-[{rep}]{op}"

    if color in ('white', 'current', 'transparent', 'inherit'):
        return m.group(0)
    if is_text:
        rep = NAMED_TEXT.get(color)
    else:
        rep = NAMED_FILL.get(color)
    if not rep:
        return m.group(0)
    return f"{m.group('pre')}{util}-[{rep}]{op}"


def convert_text(src):
    out = TOKEN.sub(convert_token, src)
    # leftover plain hexes (inline styles, rgba-ish, css strings)
    def hexrep(m):
        h = m.group(0).upper()
        if h in ACCENT:
            return ACCENT[h][1]
        if h in SURF:
            return SURF[h]
        return m.group(0)
    out = re.sub(r'#[0-9A-Fa-f]{6}\b', hexrep, out)
    return out


SKIP = ('src/components/home/', 'src/components/ui/CustomSelect.tsx',
        'src/components/ui/StatusBadge.tsx', 'src/layouts/PublicLayout.tsx')

TARGETS = []
for root in ['src/layouts', 'src/pages/admin', 'src/pages/leader', 'src/pages/judge',
             'src/pages/media', 'src/pages/coordinator', 'src/pages/participant', 'src/components']:
    for dp, _, fns in os.walk(root):
        for fn in fns:
            p = os.path.join(dp, fn)
            if fn.endswith(('.tsx', '.ts')) and not p.startswith(SKIP):
                TARGETS.append(p)
TARGETS.append('src/pages/public/DemoLoginPage.tsx')  # the sign-in screen is part of the managing side

changed = []
for path in TARGETS:
    src = open(path, encoding='utf-8').read()
    out = convert_text(src)
    if out != src:
        open(path, 'w', encoding='utf-8').write(out)
        changed.append(path)

print(f'{len(changed)} files changed')
for p in changed:
    print(' ', p)
