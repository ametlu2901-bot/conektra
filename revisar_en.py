import re, glob, os, html
bad = {}
for f in glob.glob('en/**/index.html', recursive=True):
    s = open(f, encoding='utf-8').read()
    s = re.sub(r'<(script|style|svg)\b.*?</\1>', '', s, flags=re.S)
    txt = re.sub(r'<[^>]+>', '\n', s)
    for l in txt.split('\n'):
        l = html.unescape(l).strip()
        if re.search(r'[áéíóúñ¿¡]|\b(el|la|los|las|de|para|con|que|tu|tus|una|por|del)\b', l) and len(l) > 3:
            bad.setdefault(l, []).append(f)
for l, fs in sorted(bad.items(), key=lambda x: -len(x[1]))[:80]:
    print(len(fs), '|', l[:110])
print(len(bad))
