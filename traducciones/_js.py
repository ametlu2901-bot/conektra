import re, sys, glob, os
LIT = re.compile(r"""'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`""")
ES = re.compile(r"[áéíóúñ¿¡]|\b(el|la|los|las|de|para|con|que|tu|tus|una|por|del|sin|tus|en|hoy|más|y)\b", re.I)
def lits(src):
    for m in LIT.finditer(src):
        s = m.group(1) if m.group(1) is not None else m.group(2) if m.group(2) is not None else m.group(3)
        if s and len(s) > 2 and ES.search(s) and re.search(r"[A-Za-zÁ-ú]{3}", s) and not s.startswith(('http', '/', '.', '#')):
            yield s
if __name__ == '__main__':
    for f in sys.argv[1:]:
        src = open(f, encoding='utf-8').read()
        seen = []
        for s in lits(src):
            if s not in seen:
                seen.append(s)
        print('==', f, len(seen))
        for s in seen: print('  ', s[:140])
