#!/usr/bin/env python3
"""Monta a página do catálogo (produtos/index.html) a partir de assets/js/dados.js: foto, medidas e preço de cada produto.
Roda sozinho na publicação do painel (chamado por completar_catalogo.py e gerar_llms.py). Uso: python3 scripts/gerar_catalogo.py
A ordem dos produtos vem de scripts/catalogo_ordem.json (mais clicados no Google primeiro); os demais entram por preço."""
import html, json, os, re, unicodedata

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://portasejanelasmarilandia.com.br/'
ZAP = 'https://wa.me/5531972592933?text='
e = lambda t: html.escape(str(t), quote=True)
# chave, nome, texto curto, página da categoria
CATS = [
    ('janelas-de-aluminio', 'Janelas de alumínio', 'De correr, com grade ou veneziana. Não enferrujam.', '../categorias/janelas-de-aluminio.html'),
    ('portas-prontas', 'Portas prontas (kit)', 'Folha com batente ou marco, para instalar direto.', '../categorias/kit-porta-pronta.html'),
    ('portas-de-madeira', 'Portas de madeira', 'Lisas, frisadas e maciças em angelim, tauari e eucalipto.', '../categorias/portas-de-madeira.html'),
    ('portas-de-aluminio', 'Portas de alumínio', 'Para entrada, cozinha, banheiro e área de serviço.', '../porta-de-aluminio/'),
    ('portas-de-correr', 'Portas de correr, camarão e sanfonadas', 'Economizam espaço na varanda, no banheiro e na cozinha.', '../categorias/portas-de-correr.html'),
    ('portas-pivotantes', 'Portas pivotantes', 'Entrada larga, que gira no pivô.', '../categorias/portas-pivotantes.html'),
    ('portas-de-aco', 'Portas de aço', 'Quadriculadas, com postigo ou veneziana.', '../categorias/portas-de-aco-e-basculantes.html'),
    ('janelas-de-aco', 'Janelas de aço', 'Com grade, veneziana ou vidro inteiro.', '../categorias/janelas-de-aco.html'),
    ('janelas-de-madeira', 'Janelas de madeira', 'Angelim e eucalipto, de abrir ou de correr.', '../janelas-de-madeira/'),
    ('vitros', 'Vitrôs, basculantes e seteiras', 'Para banheiro, cozinha e vãos pequenos.', '../categorias/vitro-maxim-ar.html'),
    ('batentes', 'Batentes, alisares e filetes', 'Acabamento da porta em angelim, tauari, sucupira e MDF.', '../categorias/batentes-e-alisares.html'),
    ('fechaduras', 'Fechaduras', 'Para porta interna, externa, de correr e portão.', '../categorias/fechaduras.html'),
    ('puxadores', 'Puxadores e dobradiças', 'Puxador, dobradiça, pivô e cremona.', '../categorias/puxadores-e-dobradicas.html'),
    ('acabamento', 'Verniz, cola e material de acabamento', 'Para instalar e proteger a madeira.', '../categorias/verniz-para-madeira.html'),
    ('outros', 'Escadas, alçapão e mesa', 'Outros itens da loja.', ''),
]


# categorias de cada página numerada do catálogo (o cliente vê uma por vez; a busca olha todas)
PAGINAS = [('janelas-de-aluminio', 'portas-prontas', 'portas-de-madeira'), ('portas-de-aluminio', 'portas-de-correr', 'portas-pivotantes'),
           ('portas-de-aco', 'janelas-de-aco', 'janelas-de-madeira'), ('vitros', 'batentes', 'fechaduras', 'puxadores', 'acabamento', 'outros')]

# acessórios: só o banner, com link para a página da categoria
MINI = ('batentes', 'fechaduras', 'puxadores', 'acabamento')

# cor do banner e posição da foto de cada categoria (fotos em assets/img/catalogo/)
BANNER = {'janelas-de-aluminio': ('preto', '60% 40%'), 'portas-prontas': ('vermelho', '60% 60%'), 'portas-de-madeira': ('amarelo', '30% 30%'), 'portas-de-aluminio': ('preto', '40% 50%'),
          'portas-de-correr': ('vermelho', '60% 60%'), 'portas-pivotantes': ('amarelo', '50% 40%'), 'portas-de-aco': ('preto', '50% 50%'), 'janelas-de-aco': ('vermelho', '50% 35%'),
          'janelas-de-madeira': ('amarelo', '50% 40%'), 'vitros': ('preto', '60% 20%'), 'batentes': ('vermelho', '60% 70%'), 'fechaduras': ('amarelo', '50% 50%'), 'puxadores': ('preto', '50% 50%'),
          'acabamento': ('vermelho', '50% 40%'), 'outros': ('amarelo', '50% 30%')}


def ler(c):
    with open(os.path.join(RAIZ, c), encoding='utf-8') as f:
        return f.read()


def norm(t):
    return unicodedata.normalize('NFKD', t).encode('ascii', 'ignore').decode().lower()


def grupo(p):
    t = norm(p['t']); tem = lambda r: re.search(r, t)
    if tem(r'^fechadura'): return 'fechaduras'
    if tem(r'^(dobradica|puxador|pivo |cremona|vara )'): return 'puxadores'
    if tem(r'^(batente|alisar|filete|marco)'): return 'batentes'
    if tem(r'^(verniz|seladora|trincha|rolo|lixa|cola|espuma|prego)'): return 'acabamento'
    if tem(r'^vitro|basculante|seteira'): return 'vitros'
    if tem(r'^janela'):
        return 'janelas-de-madeira' if tem(r'\bmadeira\b') else 'janelas-de-aco' if tem(r'\baco\b') else 'janelas-de-aluminio'
    if tem(r'^(porta|portao|folha de porta|kit porta|kit para porta)'):
        if tem(r'porta pronta'): return 'portas-prontas'
        if tem(r'correr|camarao|sanfonada'): return 'portas-de-correr'
        if tem(r'pivotante'): return 'portas-pivotantes'
        if tem(r'\b(aco|ferro)\b') or p['c'] == 'Portas de aço': return 'portas-de-aco'
        return 'portas-de-madeira' if p['c'] == 'Portas de madeira' or tem(r'\bmadeira\b|angelim|^folha de porta') else 'portas-de-aluminio'
    return 'outros'


def brl(v):
    s = f'{v:,.2f}'.replace(',', 'X').replace('.', ',').replace('X', '.')
    return 'R$ ' + s


def curto(v):
    return brl(v).removesuffix(',00').replace(' ', chr(160))


def menor(p):
    return min([v['p'] for v in p['v'] if v.get('p')], default=0)


def medidas(p):
    def um(t):
        m = re.fullmatch(r'\s*([\d,]+)\s*[xX]\s*([\d,]+)\s*(?:cm)?\s*', t)
        if m:
            cm = lambda x: str(round(float(x.replace(',', '.')) * 100)) if ',' in x else str(int(x))
            return f'{cm(m[1])}x{cm(m[2])} cm'
        return re.sub(r'(\d)(cm|ml|L)\b', r'\1 \2', t)
    vistos = list(dict.fromkeys(um((v['a'].get('Tamanho') or v['n']).split('·')[-1].strip()) for v in p['v']))
    if vistos in (['Padrão'], ['Unidade']): return 'Modelo único'
    if all(x.endswith(' cm') for x in vistos):
        vistos = [x[:-3] for x in vistos]; fim = ' cm'
    else: fim = ''
    return ', '.join(vistos[:3]) + fim + (f' e mais {len(vistos) - 3}' if len(vistos) > 3 else '')


def rel(u):
    return u[len('produtos/'):] if u.startswith('produtos/') else '../' + u


def foto(p, lado=400):
    k = p.get('k') or p['i'][0]; peq = re.sub(r'\.webp$', '-400.webp', k)
    return '../' + (peq if os.path.exists(os.path.join(RAIZ, peq)) else k)


def termos(p):
    """Todas as medidas, nas duas ordens (80x210 e 210x80), para a busca da página."""
    out = []
    for v in p['v']:
        for a, b in re.findall(r'(\d+(?:,\d+)?)\s*[xX]\s*(\d+(?:,\d+)?)', v['a'].get('Tamanho') or v['n']):
            a, b = (str(round(float(x.replace(',', '.')) * 100)) if ',' in x else x for x in (a, b))
            out += [f'{a}x{b}', f'{b}x{a}']
        out.append(v['a'].get('Tamanho') or v['n'])
    return ' '.join(dict.fromkeys(out))


def card(p):
    pr = [v['p'] for v in p['v'] if v.get('p')]
    valor = (f'<small>{"A partir de" if min(pr) != max(pr) else "Por"}</small> {brl(min(pr))}' if pr else 'Consultar preço')
    return (f'<li data-p="{menor(p):g}" data-m="{e(termos(p))}"><a href="{rel(p["u"])}"><img src="{foto(p)}" alt="{e(p["t"])}" width="300" height="300" loading="lazy" decoding="async">'
            f'<b>{e(p["t"])}</b><span class="ct-med">{e(medidas(p))}</span><em>{valor}</em><span class="ct-ver">Ver medidas</span></a></li>')


def completar_paginas(G):
    """Põe na página de cada categoria os produtos do grupo que ainda não estão lá."""
    import gerar_categorias as gc
    w = gc.catalogo()[1]
    for k, _, _, url in CATS:
        if not url: continue
        arq = os.path.normpath('produtos/' + url); arq += '/index.html' if os.path.isdir(os.path.join(RAIZ, arq)) else ''
        t = ler(arq); i, j = t.index('<main'), t.index('</main>'); m = t[i:j]
        tem = lambda p: re.search(r'href="\.\./' + re.escape(p['u']) + r'"', m)
        falta = [p for p in G[k] if not tem(p)]
        pos = m.rfind('</article>')
        if not falta or pos < 0:
            if falta: print('sem grade de produtos:', arq)
            continue
        pos += len('</article>')
        m = m[:pos] + ''.join(gc.card(p, w) for p in falta) + m[pos:]
        n = m.count('<article')
        m = re.sub(r'\b\d+ opções', f'{n} opções', m)
        def ld(mm):
            try: g = json.loads(mm[1])
            except ValueError: return mm[0]
            for x in g.get('@graph', []):
                if x.get('@type') == 'ItemList' and x.get('itemListElement'):
                    l = x['itemListElement']
                    l += [{'@type': 'ListItem', 'position': len(l) + q, 'name': p['t'], 'url': SITE + p['u']} for q, p in enumerate(falta, 1)]
                    x['numberOfItems'] = len(l)
            return '<script type="application/ld+json">' + json.dumps(g, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + '</script>'
        t = re.sub(r'<script type="application/ld\+json">(.*?)</script>', ld, t[:i], flags=re.S) + m + t[j:]
        with open(os.path.join(RAIZ, arq), 'w', encoding='utf-8', newline='') as f: f.write(t)
        print(f'{arq}: +{len(falta)}, agora {n}')


def main():
    P = json.loads(re.search(r'const P = (\[.*?\]);\s*\n', ler('assets/js/dados.js'), re.S)[1])
    P = [p for p in P if p.get('i') and os.path.exists(os.path.join(RAIZ, p['u'] + ('index.html' if p['u'].endswith('/') else '')))]
    ordem = {c: i for i, c in enumerate(json.loads(ler('scripts/catalogo_ordem.json')))}
    G = {c[0]: [] for c in CATS}
    for p in P: G[grupo(p)].append(p)
    for l in G.values(): l.sort(key=lambda p: (ordem.get(p['f'], 999), menor(p) or 1e9))
    cats = [c for c in CATS if G[c[0]]]
    completar_paginas(G)
    n = len(P); num = lambda k: len(G[k]); base = {k: min((menor(p) for p in l if menor(p)), default=0) for k, l in G.items()}
    topo = {k: max((menor(p) for p in l), default=0) for k, l in G.items()}
    por = {p['f']: p for p in P}; vitrine = {'portas-de-aluminio': por.get('p039'), 'vitros': por.get('p019'), 'portas-de-correr': por.get('p030')}
    tiles = ''.join(f'<a href="#{k}"><img src="{foto(vitrine.get(k) or G[k][0])}" alt="" width="120" height="120" decoding="async"><span><b>{nome}</b><small>{num(k)} modelos, desde {curto(base[k])}</small></span></a>' for k, nome, _, _ in cats[:10])
    menu = ''.join(f'<a href="#{k}">{nome} <span>{num(k)}</span></a>' for k, nome, _, _ in cats)
    secs = ''
    for k, nome, txt, url in cats:
        mini = k in MINI; pg = next(i for i, l in enumerate(PAGINAS, 1) if k in l)
        mais = f'<a class="ct-mais" href="{url}">Ver os {num(k)} modelos</a>' if url and not mini else ''
        guia = f'<a class="ct-guia" href="{url}">Ver os {num(k)} modelos</a>' if url else ''
        if k == MINI[0]: secs += '<div class="ct-minis">'
        cor, foco = BANNER[k]
        secs += (f'<section id="{k}" data-pg="{pg}" class="ct-sec{" ct-mini" if mini else ""}" aria-labelledby="t-{k}"><div class="ct-ban {cor}"><div class="ct-btx"><h2 id="t-{k}">{nome}</h2><p>{txt}</p>'
                 f'<p class="ct-selo"><small>a partir de</small> <b>{curto(base[k])}</b></p>{guia}</div>'
                 f'<img src="../assets/img/catalogo/{k}.webp" alt="" width="900" height="900" loading="lazy" decoding="async" style="object-position:{foco}"></div>'
                 f'<ul>{"".join(card(p) for p in G[k])}</ul>{mais}</section>')
        if k == MINI[-1]: secs += '</div>'
    pags = ''.join(f'<a href="?pagina={i}" data-num="{i}">{i}</a>' for i in range(1, len(PAGINAS) + 1)) + '<a href="?pagina=2" data-num="mais" aria-label="Próxima página">Próxima</a>'
    linhas = ''.join(f'<tr role="row"><th role="rowheader" scope="row"><a href="#{k}"><img src="{foto(vitrine.get(k) or G[k][0])}" alt="" width="120" height="120" loading="lazy" decoding="async">{nome}</a></th><td role="cell" class="ct-de">{curto(base[k])}</td><td role="cell" class="ct-ate">até {curto(topo[k])}</td><td role="cell" class="ct-qt">{num(k)} modelos</td></tr>' for k, nome, _, _ in cats[:10])
    faq = [
        ('De qual loja é este catálogo?', f'Da Portas e Janelas Marilândia, loja física em Belo Horizonte, na R. Júlio Mesquita, 193. São {n} produtos com foto, medida e preço. Atendimento de segunda a sexta, das 8h às 18h, e sábado, das 8h às 13h.'),
        ('Qual o preço de uma porta?', f'No catálogo, portas de madeira começam em {brl(base["portas-de-madeira"])}, portas prontas com batente ou marco em {brl(base["portas-prontas"])}, portas de alumínio em {brl(base["portas-de-aluminio"])} e portas de aço em {brl(base["portas-de-aco"])}. O valor muda com a medida e o modelo.'),
        ('Qual o preço de uma janela?', f'Janelas de alumínio começam em {brl(base["janelas-de-aluminio"])}, de aço em {brl(base["janelas-de-aco"])} e de madeira em {brl(base["janelas-de-madeira"])}. Vitrôs e basculantes para banheiro começam em {brl(base["vitros"])}.'),
        ('O preço inclui entrega e instalação?', 'Não. O frete é combinado pelo WhatsApp conforme o endereço e a instalação é orçada à parte. A loja tem montador próprio em Minas Gerais, e a retirada na loja é grátis.'),
        ('Os produtos estão em estoque?', 'A loja trabalha com pronta entrega nas medidas do catálogo. Confirme a medida e o lado de abertura pelo WhatsApp antes de fechar o pedido.'),
        ('Vocês entregam fora de Belo Horizonte?', 'Sim. Em Minas Gerais a entrega é feita com veículo próprio. Para outros estados, o envio é por transportadora.'),
        ('Quais são as formas de pagamento?', 'Cartão em até 10x ou desconto no pagamento à vista em dinheiro. Peça o valor à vista pelo WhatsApp.'),
        ('Tem o catálogo em PDF?', 'O catálogo fica nesta página, sempre com o preço atual. Para guardar uma cópia, use Imprimir no navegador e escolha Salvar como PDF: todos os produtos aparecem.'),
    ]
    principal = f'''<main class="ct">
<div class="ct-cab"><div class="wrap"><nav class="ct-trilha" aria-label="Trilha"><a href="../">Início</a> › Catálogo</nav>
<div class="ct-hero"><div><h1>Catálogo de portas e janelas com preços</h1>
<p>{n} produtos a pronta entrega em Belo Horizonte, em madeira, alumínio, aço e PVC.</p>
<a class="ct-chama" href="{ZAP}Ol%C3%A1%21%20Vi%20o%20cat%C3%A1logo%20no%20site%20e%20quero%20um%20or%C3%A7amento." target="_blank" rel="noopener">Pedir preço no WhatsApp</a></div>
<div class="ct-etqs"><a href="#portas-de-madeira"><span>Portas de madeira desde</span><b>{curto(base["portas-de-madeira"])}</b></a><a href="#janelas-de-aluminio"><span>Janelas de alumínio desde</span><b>{curto(base["janelas-de-aluminio"])}</b></a></div></div>
<nav class="ct-tipos" aria-label="Tipos de produto">{tiles}</nav></div></div>
<div class="wrap ct-corpo" id="catalogo">
<aside class="ct-lado"><form id="ctFiltro" role="search"><label for="ctQ">Procurar no catálogo</label><input id="ctQ" type="search" placeholder="Ex.: 100x120" autocomplete="off">
<label for="ctMax">Preço</label><select id="ctMax"><option value="">Todos</option><option value="300">Até R$ 300</option><option value="500">Até R$ 500</option><option value="1000">Até R$ 1.000</option><option value="2000">Até R$ 2.000</option></select></form>
<nav aria-label="Categorias">{menu}</nav></aside>
<div class="ct-lista"><p id="ctAviso" role="status" hidden></p>{secs}<nav class="ct-pags" aria-label="Páginas do catálogo">{pags}</nav></div></div>
<section class="ct-precos" aria-labelledby="t-precos"><div class="wrap"><h2 id="t-precos">Quanto custam portas e janelas</h2><p>Do modelo mais barato ao mais caro, na menor medida. Frete e instalação à parte.</p>
<table role="table"><thead role="rowgroup"><tr role="row"><th role="columnheader">Tipo</th><th role="columnheader">Mais barato</th><th role="columnheader">Mais caro</th><th role="columnheader">Modelos</th></tr></thead><tbody role="rowgroup">{linhas}</tbody></table></div></section>
<section class="wrap ct-duv" aria-labelledby="t-faq"><div class="ct-ajuda"><h2 id="t-faq">Ficou com dúvida?</h2><p>Mande a foto e as medidas do vão. A loja confere o modelo e passa o valor com frete.</p><a href="{ZAP}Ol%C3%A1%21%20Vi%20o%20cat%C3%A1logo%20no%20site%20e%20quero%20um%20or%C3%A7amento." target="_blank" rel="noopener">Chamar no WhatsApp</a>
<p class="ct-guias"><a href="../guias/medidas-padrao-portas-janelas.html">Tabela de medidas padrão</a><a href="../blog/como-medir-o-vao-antes-de-comprar/">Como medir o vão</a></p></div>
<div class="ct-perg">{"".join(f"<details><summary>{q}</summary><p>{r}</p></details>" for q, r in faq)}</div></section>
</main>'''
    titulo = 'Catálogo de Portas e Janelas com Preços em BH | Marilândia'
    desc = f'Catálogo com {n} portas, janelas, vitrôs e acessórios: foto, medidas e preço. Loja em BH, pronta entrega, frete para a Grande BH e envio para o Brasil.'
    loja = {'@type': 'HomeAndConstructionBusiness', '@id': SITE + '#loja', 'name': 'Portas e Janelas Marilândia', 'url': SITE, 'telephone': '+55 31 97259-2933',
            'address': {'@type': 'PostalAddress', 'streetAddress': 'R. Júlio Mesquita, 193', 'addressLocality': 'Belo Horizonte', 'addressRegion': 'MG', 'addressCountry': 'BR'}}
    pos = 0; itens = []
    for k, *_ in cats:
        for p in G[k]:
            pos += 1; itens.append({'@type': 'ListItem', 'position': pos, 'url': SITE + p['u'], 'name': p['t']})
    g = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'CollectionPage', '@id': SITE + 'produtos/', 'url': SITE + 'produtos/', 'name': 'Catálogo de portas e janelas com preços', 'description': desc, 'inLanguage': 'pt-BR', 'about': {'@id': SITE + '#loja'},
         'mainEntity': {'@type': 'ItemList', 'numberOfItems': n, 'itemListElement': itens}},
        {'@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': 1, 'name': 'Início', 'item': SITE}, {'@type': 'ListItem', 'position': 2, 'name': 'Catálogo', 'item': SITE + 'produtos/'}]},
        {'@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': r}} for q, r in faq]}, loja]}
    t = antes = ler('produtos/index.html')
    i, j = t.index('<main'), t.index('</main>') + 7
    cab = t[:i]
    cab = re.sub(r'<script type="application/ld\+json">.*?</script>\s*', '', cab, flags=re.S)
    cab = re.sub(r'<style id="catalogo-css">.*?</style>', '', cab, flags=re.S)
    cab = re.sub(r'(<title>).*?(</title>)', lambda m: m[1] + titulo + m[2], cab)
    for a in ('name="description"', 'property="og:description"', 'name="twitter:description"'):
        cab = re.sub(r'(<meta ' + a + r' content=")[^"]*', lambda m: m[1] + e(desc), cab)
    for a in ('property="og:title"', 'name="twitter:title"', 'name="twitter:image:alt"'):
        cab = re.sub(r'(<meta ' + a + r' content=")[^"]*', lambda m: m[1] + titulo, cab)
    cab = re.sub(r'catalogo\.css\?v=\d+', 'catalogo.css?v=5', cab); cab = re.sub(r'catalogo\.js\?v=\d+', 'catalogo.js?v=4', cab)
    if 'catalogo.css' not in cab:
        cab = cab.replace('</head>', '<link rel="stylesheet" href="../assets/css/catalogo.css?v=3"><script defer src="../assets/js/catalogo.js?v=3"></script></head>')
    cab = cab.replace('</head>', '<script type="application/ld+json">' + json.dumps(g, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + '</script></head>')
    t = cab + principal + t[j:]
    if t != antes:
        with open(os.path.join(RAIZ, 'produtos/index.html'), 'w', encoding='utf-8') as f: f.write(t)
    print(f'catálogo: {n} produtos em {len(cats)} categorias;', ', '.join(f'{k} {num(k)}' for k, *_ in cats))


if __name__ == '__main__':
    main()
