#!/usr/bin/env python3
"""Inclui em produtos/index.html todo produto de assets/js/dados.js que ainda não está na lista.
Só acrescenta; quem tira produto inativo é o publicar_inativos.py. Uso: python3 scripts/completar_catalogo.py"""
import html, json, os, re

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def ler(c):
    with open(os.path.join(RAIZ, c), encoding='utf-8') as f:
        return f.read()

def chave(href):
    h = href.split('?')[0].split('#')[0].rstrip('/')
    return re.sub(r'(/index)?\.html$', '', h).rsplit('/', 1)[-1]

def main():
    P = json.loads(re.search(r'const P = (\[.*?\]);', ler('assets/js/dados.js'), re.S)[1])
    t = ler('produtos/index.html')
    ini = t.index('<div id="catalogo">')
    fim = t.index('</main>', ini)
    bloco = t[ini:fim]
    presentes = {chave(h) for h in re.findall(r'<li><a href="([^"]+)"', bloco)}
    novos = 0
    for p in P:
        u = p.get('u') or f'produtos/{p["h"]}/'
        if {p['h'], chave(u)} & presentes or not p['i']:
            continue
        href = u[len('produtos/'):] if u.startswith('produtos/') else '../' + u
        if not os.path.exists(os.path.join(RAIZ, u, 'index.html') if u.endswith('/') else os.path.join(RAIZ, u)):
            print('sem página, ficou de fora:', p['f'], p['t'])
            continue
        nome, cat = html.escape(p['t']), html.escape(p['c'])
        item = (f'<li><a href="{href}"><img src="../{p["i"][0]}" alt="{nome}" width="300" height="300" loading="lazy" '
                f'decoding="async"><b>{nome}</b><em>Ver produto</em></a></li>')
        abre = f'<summary><h2>{cat}</h2>'
        if abre not in bloco:
            pos = bloco.rindex('</div>')
            bloco = bloco[:pos] + f'<details>{abre}<span>0</span></summary><ul></ul></details>' + bloco[pos:]
        pos = bloco.index('</ul></details>', bloco.index(abre))
        bloco = bloco[:pos] + item + bloco[pos:]
        presentes.add(p['h'])
        novos += 1
    bloco = re.sub(r'(<span>)\d+(</span></summary><ul>)(.*?)(</ul></details>)',
                   lambda m: f'{m[1]}{m[3].count("<li>")}{m[2]}{m[3]}{m[4]}', bloco, flags=re.S)
    if bloco != t[ini:fim]:
        with open(os.path.join(RAIZ, 'produtos/index.html'), 'w', encoding='utf-8') as f:
            f.write(t[:ini] + bloco + t[fim:])
    print(f'{novos} produto(s) incluído(s); {bloco.count("<li>")} na lista, {len(P)} no cadastro.')

if __name__ == '__main__':
    main()
