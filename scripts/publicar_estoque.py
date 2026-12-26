"""Fase 4B-2: estoque (disponível/esgotado) por variação.
dados.js ganha "e":0 nas variações esgotadas; JSON-LD, meta e feed acompanham."""
import json, os, re

from paginas import id_no_feed, pagina


def estado_atual(P):
    return {v['s']: (v.get('e') != 0) for p in P for v in p['v']}


def mudancas(P, snap):
    """{cod: {sku: em_estoque_novo}} só do que mudou."""
    antigos = {p['f']: p for p in P}
    res = {}
    for n in snap['produtos']:
        p = antigos.get(n['codigo'])
        if not p:
            continue
        o = {v['s']: (v.get('e') != 0) for v in p['v']}
        mud = {v['sku']: bool(v.get('em_estoque', True)) for v in n['variacoes']
               if v['sku'] in o and o[v['sku']] != bool(v.get('em_estoque', True))}
        if mud:
            res[n['codigo']] = mud
    return res


def patch_dados(texto, mud):
    for sku, em in mud.items():
        pad = re.compile(r'("s":"' + re.escape(sku) + r'","a":\{[^}]*\},"n":"(?:[^"\\]|\\.)*","p":[0-9.]+,"o":[0-9.]+)(,"e":0)?')
        texto, n = pad.subn(lambda m: m.group(1) + ('' if em else ',"e":0'), texto)
        if n != 1:
            raise RuntimeError(f'dados.js: não achei a variação {sku} (achei {n}).')
    return texto


def patch_feed(texto, mud_por_prod, novos, por_cod, avisos=None):
    for cod, mud in mud_por_prod.items():
        for sku, em in mud.items():
            i = id_no_feed(texto, por_cod[cod], sku)
            if i is None:
                if avisos is not None: avisos.append(f'feed-google.xml: variação {sku} não está no feed (estoque não atualizado lá).')
                continue
            if i != sku:   # um item só para o produto inteiro: disponível se houver alguma opção
                em = any(v.get('em_estoque', True) for v in novos[cod]['variacoes'])
            pad = re.compile(r'(<g:id>' + re.escape(i) + r'</g:id>(?:(?!</item>).)*?<g:availability>)(?:in_stock|out_of_stock)(</g:availability>)', re.S)
            texto = pad.sub(lambda m: m.group(1) + ('in_stock' if em else 'out_of_stock') + m.group(2), texto, count=1)
    return texto


def patch_pagina(texto, mud, todos_esgotados):
    for sku, em in mud.items():
        pad = re.compile(r'("sku":"' + re.escape(sku) + r'"[^{}]{0,500}?"availability":"https://schema\.org/)(?:InStock|OutOfStock)')
        texto = pad.sub(lambda m: m.group(1) + ('InStock' if em else 'OutOfStock'), texto)
    texto = re.sub(r'(<meta property="product:availability" content=")(?:in stock|out of stock)(")',
                   lambda m: m.group(1) + ('out of stock' if todos_esgotados else 'in stock') + m.group(2), texto)
    return texto


def aplicar(raiz, P, snap, dry=False):
    """Devolve (arquivos_alterados, avisos)."""
    mud_por_prod = mudancas(P, snap)
    if not mud_por_prod:
        return [], []
    avisos, alterados = [], []
    ler = lambda rel: open(os.path.join(raiz, rel), encoding='utf-8').read()
    def gravar(rel, t):
        if not dry:
            open(os.path.join(raiz, rel), 'w', encoding='utf-8', newline='').write(t)
        alterados.append(rel)
    todos = {}
    mud_total = {}
    por_cod = {p['f']: p for p in P}
    novos = {n['codigo']: n for n in snap['produtos']}
    for cod, mud in mud_por_prod.items():
        mud_total.update(mud)
        todos[cod] = all(not v.get('em_estoque', True) for v in novos[cod]['variacoes'])
    d = ler('assets/js/dados.js'); nd = patch_dados(d, mud_total)
    if nd != d: gravar('assets/js/dados.js', nd)
    for arq, av in (('feed-google.xml', avisos), ('feed-local.xml', None)):
        f = ler(arq); nf = patch_feed(f, mud_por_prod, novos, por_cod, av)
        if nf != f: gravar(arq, nf)
    for cod, mud in mud_por_prod.items():
        for rel in (pagina(por_cod[cod]),):
            if os.path.exists(os.path.join(raiz, rel)):
                t = ler(rel); n = patch_pagina(t, mud, todos[cod])
                if n != t: gravar(rel, n)
    if not dry:  # conferência
        m = re.search(r'const P = (\[.*?\]);\n', ler('assets/js/dados.js'), re.S)
        P2 = {v['s']: (v.get('e') != 0) for p in json.loads(m.group(1)) for v in p['v']}
        for sku, em in mud_total.items():
            if P2.get(sku) != em:
                raise RuntimeError(f'Conferência do estoque falhou em {sku}.')
    return sorted(set(alterados)), avisos
