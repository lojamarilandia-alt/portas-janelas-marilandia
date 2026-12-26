#!/usr/bin/env python3
"""Troca o ?v= dos arquivos do catálogo pelo resumo do conteúdo, em todas as páginas.
Sem isso o navegador do cliente continua com a cópia antiga (preço, estoque, menu) depois de uma publicação."""
import glob, hashlib, os, re

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARQUIVOS = ['dados', 'loja', 'filtros', 'beneficios', 'geo', 'convite-zap', 'rodape']


def versionar(raiz=RAIZ):
    v = {}
    for a in ARQUIVOS:
        with open(os.path.join(raiz, 'assets/js', a + '.js'), 'rb') as f:
            v[a] = hashlib.md5(f.read()).hexdigest()[:8]
    pad = re.compile(r'(assets/js/(' + '|'.join(ARQUIVOS) + r')\.js)(?:\?v=[A-Za-z0-9]+)?(?=["\'])')
    n = 0
    for arq in glob.glob(os.path.join(raiz, '**', '*.html'), recursive=True):
        with open(arq, encoding='utf-8', newline='') as f:
            t = f.read()
        novo = pad.sub(lambda m: f'{m[1]}?v={v[m[2]]}', t)
        if novo != t:
            with open(arq, 'w', encoding='utf-8', newline='') as f:
                f.write(novo)
            n += 1
    return n


if __name__ == '__main__':
    print(versionar(), 'página(s) apontando para a versão nova')
