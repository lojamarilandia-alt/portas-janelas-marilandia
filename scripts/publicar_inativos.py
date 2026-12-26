#!/usr/bin/env python3
"""Tira do ar os produtos que ficaram INATIVOS no painel (caixa "Produto ativo" desmarcada).

O produto some do site, do feed do Google, do mapa do site (sitemap) e dos cartões/listas das outras páginas.
Nada é perdido: o histórico do GitHub guarda tudo, e marcar "Produto ativo" de novo e publicar não traz a página
de volta sozinho (peça para restaurar do histórico).

Trava de segurança: se a publicação tirar mais de 60% do catálogo de uma vez, NADA é removido
(provável erro de leitura do painel) e isso aparece no relatório.
"""
import glob, json, os, re, shutil

from paginas import Paginas, _nome, endereco

LIMITE_REMOCAO = 0.60
PASTAS_IGNORADAS = ('.git/', 'node_modules/', 'ferramentas/', 'scripts/', 'painel/', 'admin/', '.github/')


def _ler(raiz, rel):
    with open(os.path.join(raiz, rel), encoding='utf-8', newline='') as f:
        return f.read()


def _gravar(raiz, rel, txt):
    with open(os.path.join(raiz, rel), 'w', encoding='utf-8', newline='') as f:
        f.write(txt)


def _ref(slug):
    """Trecho que identifica um link para a página do produto (pasta, .html ou endereço do site)."""
    return re.compile(r'/produtos/' + re.escape(slug) + r'(?:/|\.html|"|\'|\?|#|<|\s|$)')


def paginas_do_produto(raiz, slug):
    """Arquivos/pastas que são a página do produto (e as páginas-atalho que apontam para ela)."""
    alvo = []
    for rel in (f'produtos/{slug}', f'produtos/{slug}.html', f'us/products/{slug}', f'es/productos/{slug}'):
        if os.path.exists(os.path.join(raiz, rel)):
            alvo.append(rel)
    for arq in glob.glob(os.path.join(raiz, '*', '**', 'products', slug), recursive=True) + glob.glob(os.path.join(raiz, '*', '**', 'productos', slug), recursive=True):
        rel = os.path.relpath(arq, raiz).replace(os.sep, '/')
        if rel not in alvo:
            alvo.append(rel)
    ref = _ref(slug)
    for arq in glob.glob(os.path.join(raiz, 'produtos', '*.html')) + glob.glob(os.path.join(raiz, 'produtos', '*', 'index.html')):
        rel = os.path.relpath(arq, raiz)
        if rel in alvo or rel == 'produtos/index.html':
            continue
        t = _ler(raiz, rel)
        # página-atalho: pequena e cuja página canônica/redirecionamento é a do produto
        if len(t) < 6000 and 'http-equiv="refresh"' in t and ref.search(t):
            alvo.append(rel[:-len('/index.html')] if rel.endswith('/index.html') else rel)
    return alvo


def _tira_json(no, ref, tirou):
    """Remove de listas do JSON-LD os itens que apontam para o produto."""
    if isinstance(no, list):
        novo = []
        for x in no:
            if isinstance(x, (dict, list)) and ref.search(json.dumps(x, ensure_ascii=False)):
                tirou[0] = True
                continue
            novo.append(_tira_json(x, ref, tirou))
        for i, x in enumerate(novo, 1):
            if isinstance(x, dict) and x.get('@type') == 'ListItem' and 'position' in x:
                x['position'] = i
        return novo
    if isinstance(no, dict):
        return {k: _tira_json(v, ref, tirou) for k, v in no.items()}
    return no


def limpar_texto(rel, t, slugs):
    """Tira de um arquivo de texto as referências aos produtos removidos. Devolve o texto novo."""
    for slug in slugs:
        ref = _ref(slug)
        if not ref.search(t):
            continue
        if rel.endswith('sitemap.xml'):
            t = re.sub(r'[ \t]*<url>(?:(?!</url>).)*?' + ref.pattern + r'(?:(?!</url>).)*?</url>[ \t]*\n?', '', t, flags=re.S)
        elif rel.endswith('.xml'):  # feeds
            t = re.sub(r'[ \t]*<item>(?:(?!</item>).)*?' + ref.pattern + r'(?:(?!</item>).)*?</item>[ \t]*\n?', '', t, flags=re.S)
        elif rel.endswith('.txt') or rel.endswith('.md'):
            t = '\n'.join(l for l in t.split('\n') if not (l.lstrip().startswith(('- [', '* [', '|')) and ref.search(l)))
        elif rel.endswith('.html'):
            def json_ld(m):
                bruto = m.group(2)
                if not ref.search(bruto):
                    return m.group(0)
                try:
                    j = json.loads(bruto)
                except ValueError:
                    return m.group(0)
                tirou = [False]
                novo = _tira_json(j, ref, tirou)
                if not tirou[0]:
                    return m.group(0)
                return m.group(1) + json.dumps(novo, ensure_ascii=False, separators=(',', ':')) + m.group(3)
            t = re.sub(r'(<script type="application/ld\+json">)(.*?)(</script>)', json_ld, t, flags=re.S)
            # cartão em lista: <li><a href=".../produto/">...</a></li>
            t = re.sub(r'<li\b[^>]*>\s*<a\b[^>]*href="[^"]*/?' + re.escape(slug) + r'(?:/|\.html)?(?:[?#][^"]*)?"(?:(?!</li>).)*?</li>\s*', '', t, flags=re.S)
            # link solto no texto (ex.: artigo do blog): fica só o texto, sem link quebrado
            t = re.sub(r'<a\b[^>]*href="[^"]*/?' + re.escape(slug) + r'(?:/|\.html)?(?:[?#][^"]*)?"[^>]*>(.*?)</a>', r'\1', t, flags=re.S)
    return t


def aplicar(raiz, P, inativos, dry=False):
    """inativos: lista de produtos (itens de P) a tirar do ar. Devolve (arquivos_alterados, avisos)."""
    avisos, alterados = [], set()
    if not inativos:
        return [], avisos
    if len(inativos) > LIMITE_REMOCAO * len(P):
        avisos.append(f'TRAVA: a publicação tiraria {len(inativos)} de {len(P)} produtos do ar; nada foi removido. Confira o painel.')
        return [], avisos
    pags = Paginas(P)
    for p in [p for p in inativos if pags.ambiguo(p)]:
        avisos.append(f'"{p["t"]}": divide o endereço com outro produto; não foi tirado do ar para não derrubar o outro. Peça para tirar à mão.')
    inativos = [p for p in inativos if not pags.ambiguo(p)]
    if not inativos:
        return [], avisos
    # a página de verdade e, se for diferente, o endereço antigo que só redireciona
    slugs = sorted({s for p in inativos for s in (_nome(endereco(p)), p['h']) if s not in pags.repetidos})
    codigos = {p['f'] for p in inativos}
    skus = {v['s'] for p in inativos for v in p['v']}

    # 1) páginas dos produtos
    apagar = []
    for s in slugs:
        apagar += paginas_do_produto(raiz, s)
    apagar = sorted(set(apagar))
    for rel in apagar:
        alterados.add(rel)
        if not dry:
            caminho = os.path.join(raiz, rel)
            shutil.rmtree(caminho) if os.path.isdir(caminho) else os.remove(caminho)

    # 2) catálogo (dados.js)
    texto = _ler(raiz, 'assets/js/dados.js')
    m = re.search(r'const P = (\[.*?\]);\n', texto, re.S)
    novo_P = [p for p in P if p['f'] not in codigos]
    texto = texto[:m.start(1)] + json.dumps(novo_P, ensure_ascii=False, separators=(',', ':')) + texto[m.end(1):]
    def tira_lanc(mm):
        itens = [c for c in re.findall(r'"([^"]+)"', mm.group(2)) if c not in codigos]
        return mm.group(1) + ','.join(f'"{c}"' for c in itens) + mm.group(3)
    texto = re.sub(r'(lancamentos:\s*\[)([^\]]*)(\])', tira_lanc, texto)
    alterados.add('assets/js/dados.js')
    if not dry:
        _gravar(raiz, 'assets/js/dados.js', texto)

    # 3) feeds, sitemap, listas, JSON-LD e llms nas outras páginas
    for arq in sorted(glob.glob(os.path.join(raiz, '**', '*'), recursive=True)):
        rel = os.path.relpath(arq, raiz).replace(os.sep, '/')
        if not os.path.isfile(arq) or rel.startswith(PASTAS_IGNORADAS) or rel == 'assets/js/dados.js':
            continue
        if not rel.endswith(('.html', '.xml', '.txt', '.md')) or rel in alterados or any(rel.startswith(a.rstrip('/') + '/') for a in apagar):
            continue
        t = _ler(raiz, rel)
        novo = limpar_texto(rel, t, slugs)
        if novo != t:
            alterados.add(rel)
            if not dry:
                _gravar(raiz, rel, novo)

    # 3b) feed-local.xml identifica as variações só pelo SKU
    if os.path.exists(os.path.join(raiz, 'feed-local.xml')):
        t = _ler(raiz, 'feed-local.xml')
        def tira_item(m):
            i = re.search(r'<g:id>([^<]+)</g:id>', m.group(0))
            return '' if i and (i.group(1) in skus or i.group(1) in codigos) else m.group(0)
        novo = re.sub(r'[ \t]*<item>.*?</item>[ \t]*\n?', tira_item, t, flags=re.S)
        if novo != t:
            alterados.add('feed-local.xml')
            if not dry:
                _gravar(raiz, 'feed-local.xml', novo)

    # 4) sobras: links que continuam apontando para páginas tiradas do ar (ex.: link solto no texto de um artigo)
    for arq in sorted(glob.glob(os.path.join(raiz, '**', '*.html'), recursive=True)):
        rel = os.path.relpath(arq, raiz).replace(os.sep, '/')
        if rel.startswith(PASTAS_IGNORADAS) or any(rel == a or rel.startswith(a + '/') for a in apagar):
            continue
        t = _ler(raiz, rel)
        for s in slugs:
            if _ref(s).search(t):
                avisos.append(f'{rel}: ainda tem link para "{s}" (página tirada do ar).')
    avisos.insert(0, f'{len(inativos)} produto(s) tirado(s) do ar: ' + ', '.join(p['t'] for p in inativos[:15]) + (' ...' if len(inativos) > 15 else ''))
    return sorted(a for a in alterados), avisos
