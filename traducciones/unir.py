import json, glob, os, sys
aqui = os.path.dirname(os.path.abspath(__file__))
idx = json.load(open(os.path.join(aqui, '_indice.json'), encoding='utf-8'))
out, vistos = {}, set()
for f in sorted(glob.glob(os.path.join(aqui, 'tr_*.txt'))):
    for linea in open(f, encoding='utf-8'):
        linea = linea.rstrip('\n')
        if not linea.strip(): continue
        n, _, en = linea.partition('|')
        n = int(n)
        if n in vistos: print('repetido', n)
        vistos.add(n)
        out[idx[n]] = en
faltan = [i for i in range(len(idx)) if i not in vistos]
print('traducidos', len(out), 'faltan', len(faltan), faltan[:20])
json.dump(out, open(os.path.join(aqui, 'en_auto.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
