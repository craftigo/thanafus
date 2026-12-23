import re, os, collections

ROOTS = ['src/layouts', 'src/pages/admin', 'src/pages/leader', 'src/pages/judge',
         'src/pages/media', 'src/pages/coordinator', 'src/pages/participant', 'src/components']
SKIP = ('StatusBadge', 'CustomSelect')

files = []
for root in ROOTS:
    for dp, _, fns in os.walk(root):
        for fn in fns:
            if fn.endswith(('.tsx', '.ts')) and not any(s in fn for s in SKIP):
                files.append(os.path.join(dp, fn))

tok_re = re.compile(r'((?:[a-z0-9-]+:)*)(bg|text|border|from|to|via|ring|fill|stroke|divide|outline|shadow|decoration|placeholder|accent)-(\[[^\]]+\]|[a-z]+(?:-\d{2,3})?)(/\d+|/\[[^\]]+\])?')

hexinfo = collections.defaultdict(lambda: collections.Counter())
namedinfo = collections.defaultdict(lambda: collections.Counter())
for f in files:
    src = open(f).read()
    for m in tok_re.finditer(src):
        col = m.group(3)
        if col.startswith('[') and '#' in col:
            h = re.search(r'#[0-9A-Fa-f]{3,8}', col)
            if h:
                hexinfo[h.group(0).upper()][m.group(2)] += 1
        elif not col.startswith('['):
            namedinfo[col][m.group(2)] += 1

print('=== HEXES (%d) ===' % len(hexinfo))
for h, c in sorted(hexinfo.items(), key=lambda kv: -sum(kv[1].values())):
    print(f"{h} total={sum(c.values()):4d} {dict(c)}")

print()
print('=== NAMED (%d) ===' % len(namedinfo))
for n, c in sorted(namedinfo.items(), key=lambda kv: -sum(kv[1].values())):
    print(f"{n} total={sum(c.values()):4d} {dict(c)}")
