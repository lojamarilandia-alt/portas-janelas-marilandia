#!/usr/bin/env python3
"""Publica as notícias do blog que já chegaram na data.

Cada notícia é um arquivo .github/blog-noticias/AAAA-MM-DD-endereco.json.
Uso:  python3 scripts/blog_noticias.py          (publica o que venceu até hoje, horário de Brasília)
      python3 scripts/blog_noticias.py --ver    (só lista o que seria publicado)
      python3 scripts/blog_noticias.py --refazer (gera de novo as páginas já publicadas)
"""
import html, json, re, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import quote

RAIZ = Path(__file__).resolve().parent.parent
AGENDA = RAIZ / '.github' / 'blog-noticias'
SITE = 'https://portasejanelasmarilandia.com.br'
MODELO = 'verga-e-contraverga-janela-medidas'  # página usada como molde (cabeçalho, rodapé e scripts)
BRASILIA = timezone(timedelta(hours=-3))
e = lambda t: html.escape(t, quote=True)
ld = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
ler = lambda p: p.read_text(encoding='utf-8')


def gravar(p, t):
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_bytes(t.encode('utf-8'))


def troca(padrao, novo, texto, flags=re.S):
    saida, n = re.subn(padrao, lambda m: novo, texto, count=1, flags=flags)
    if n != 1:
        sys.exit(f'Trecho não encontrado no molde: {padrao[:70]}')
    return saida


def foto(n, base='../../'):
    return f'{base}assets/img/blog/{n}.webp'


def cartao(n, base, nivel, pasta=''):
    return (f'<article class="bm-card" data-cat="noticias"><a class="bm-foto" href="{pasta}{n["slug"]}/" tabindex="-1" aria-hidden="true">'
            f'<img src="{foto(n["capa"], base)}" alt="" width="720" height="540" loading="lazy" decoding="async"></a><div><span class="bm-tag">Notícias</span>'
            f'<h{nivel}><a href="{pasta}{n["slug"]}/">{e(n["titulo"])}</a></h{nivel}><p>{e(n["descricao"])}</p>'
            f'<span class="bm-ass">{data_br(n)}</span></div></article>')


def data_br(n):
    return '/'.join(reversed(n['data'].split('-')))


def minutos(n):
    palavras = len(re.sub(r'<[^>]+>', ' ', n['resumo'] + n['corpo'] + ' '.join(q + r for q, r in n['faq'])).split())
    return max(2, round(palavras / 200))


def video_html(v):
    b = f'../../assets/video/blog/{v["arquivo"]}'
    return (f'<figure class="bl-capa"><div class="bl-video"><video controls muted playsinline preload="none" width="960" height="540" poster="{b}.webp" '
            f'title="{e(v["nome"])}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"><source src="{b}.mp4" type="video/mp4"></video></div>'
            f'<figcaption>{e(v["legenda"])} Imagens: Pexels.</figcaption></figure>')


def foto_html(f):
    return (f'<figure class="bl-capa bm-capa"><img src="{foto(f["arquivo"])}" alt="{e(f["alt"])}" width="1200" height="800" loading="lazy" decoding="async">'
            f'<figcaption>{e(f["legenda"])} Foto: Pexels.</figcaption></figure>')


# Banners da própria loja: (foto, título, parte em destaque, linha de apoio, texto do botão, pedido na mensagem)
BANNERS = {
    'janela': ('janela', 'Janela nova,', 'casa mais fresca', 'Vários tamanhos a pronta entrega', 'Pedir orçamento', 'uma janela'),
    'porta': ('porta', 'A entrada que', 'sua casa merece', 'Portas de madeira, alumínio e aço', 'Pedir orçamento', 'uma porta'),
    'grade': ('grade', 'Mais proteção', 'sem perder o vento', 'Portas e janelas com grade', 'Pedir orçamento', 'porta ou janela com grade'),
    'instalacao': ('instalacao', 'A gente entrega', 'e instala em Minas', 'Em até 10x no cartão', 'Pedir orçamento', 'portas e janelas com instalação'),
}
FEED = '<link rel="alternate" type="application/rss+xml" title="Blog da Portas e Janelas Marilândia" href="/blog/feed.xml">'
CSS_BANNER = (
    '<style>.bn{position:relative;display:block;overflow:hidden;margin:2rem 0;border-radius:1.25rem;aspect-ratio:16/9;background:#18181b;box-shadow:0 8px 24px rgb(0 0 0/.16)}'
    '.texto a.bn{text-decoration:none;color:#fff}.bn .bn-ft{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}'
    '.bn::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgb(0 0 0/.82) 0,rgb(0 0 0/.6) 42%,rgb(0 0 0/0) 78%)}'
    '.bn-tx{position:absolute;z-index:1;inset:0;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;gap:.3rem;padding:1.75rem;line-height:1.15}'
    '.bn-tx b,.bn-tx mark{font-size:1.9rem;font-weight:800;text-transform:uppercase}.bn-tx mark{background:#FFD100;color:#18181b;padding:.1rem .5rem}'
    '.bn-tx small{margin:.55rem 0 .9rem;font-size:1rem}.bn-bt{border-radius:999px;background:#15803d;color:#fff;font-size:1rem;font-weight:800;padding:.8rem 1.4rem}'
    '.bn .bn-logo{position:absolute;z-index:1;right:1rem;bottom:1rem;width:7.5rem;height:auto;border-radius:.5rem}'
    '@media(max-width:640px){.bn{aspect-ratio:1/1}.bn::after{background:linear-gradient(0deg,rgb(0 0 0/.88) 0,rgb(0 0 0/.62) 45%,rgb(0 0 0/0) 80%)}'
    '.bn-tx{justify-content:flex-end;padding:1.1rem}.bn-tx b,.bn-tx mark{font-size:1.45rem}.bn-tx small{margin:.4rem 0 .7rem;font-size:.95rem}.bn .bn-logo{top:.9rem;bottom:auto;right:.9rem;width:6.2rem}}</style>')


def banner(chave, n):
    img, linha1, linha2, apoio, botao, quero = BANNERS[chave]
    zap = 'https://wa.me/5531972592933?text=' + quote(f'Olá! Vi no blog "{n["titulo"]}" e quero um orçamento de {quero}.\nMedida do vão: \nMinha cidade: ')
    return (f'<a class="bn" data-banner="{chave}" href="{e(zap)}" target="_blank" rel="noopener" aria-label="{e(linha1)} {e(linha2)}. {e(apoio)}. {e(botao)} no WhatsApp">'
            f'<img class="bn-ft" src="{foto("banner-" + img)}" alt="" width="1200" height="896" loading="lazy" decoding="async">'
            f'<span class="bn-tx"><b>{e(linha1)}</b><mark>{e(linha2)}</mark><small>{e(apoio)}</small><span class="bn-bt">{e(botao)}</span></span>'
            f'<img class="bn-logo" src="../../assets/img/logo.svg" alt="" width="399" height="105" loading="lazy" decoding="async"></a>')


def pagina(n, todas):
    url = f'{SITE}/blog/{n["slug"]}/'
    h = ler(RAIZ / 'blog' / MODELO / 'index.html')
    antigo = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', h, re.S).group(1))
    loja = next(g for g in antigo['@graph'] if g.get('@id', '').endswith('/#loja'))
    publicado = n['data'] + 'T08:00:00-03:00'
    capa = f'{SITE}/assets/img/blog/{n["capa"]}.webp'
    vid = f'{SITE}/assets/video/blog/{n["video"]["arquivo"]}'
    grafo = [
        {'@type': 'NewsArticle', '@id': url + '#artigo', 'headline': n['titulo'], 'description': n['descricao'],
         'datePublished': publicado, 'dateModified': publicado, 'inLanguage': 'pt-BR', 'mainEntityOfPage': url, 'articleSection': 'Notícias',
         'keywords': n['palavras'], 'image': [capa] + [f'{SITE}/assets/img/blog/{f["arquivo"]}.webp' for f in n['fotos']],
         'video': {'@id': url + '#video'}, 'citation': [u for _, u in n['fontes']],
         'author': {'@id': SITE + '/#loja'}, 'publisher': {'@id': SITE + '/#loja'}},
        {'@type': 'VideoObject', '@id': url + '#video', 'name': n['video']['nome'], 'description': n['video']['legenda'],
         'thumbnailUrl': vid + '.webp', 'contentUrl': vid + '.mp4', 'uploadDate': publicado, 'duration': n['video']['duracao']},
        {'@type': 'FAQPage', '@id': url + '#faq', 'mainEntity': [
            {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': r}} for q, r in n['faq']]},
        {'@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'Início', 'item': SITE + '/'},
            {'@type': 'ListItem', 'position': 2, 'name': 'Blog', 'item': SITE + '/blog/'},
            {'@type': 'ListItem', 'position': 3, 'name': n['trilha'], 'item': url}]},
        loja]
    h = troca(r'<script type="application/ld\+json">.*?</script>', '<script type="application/ld+json">' + ld({'@context': 'https://schema.org', '@graph': grafo}) + '</script>', h)
    h = troca(r'<title>.*?</title>', f'<title>{e(n["title"])}</title>', h)
    h = troca(r'<link rel="canonical"[^>]*>', f'<link rel="canonical" href="{url}">', h)
    for chave, valor in (('name="description"', n['descricao']), ('property="og:title"', n['title']), ('property="og:description"', n['descricao']),
                         ('property="og:url"', url), ('property="og:image"', capa), ('name="twitter:title"', n['title']),
                         ('name="twitter:description"', n['descricao']), ('name="twitter:image"', capa), ('name="twitter:image:alt"', n['alt'])):
        h = troca(rf'<meta {re.escape(chave)} content="[^"]*">', f'<meta {chave} content="{e(valor)}">', h)
    h = troca(r'</head>', FEED + CSS_BANNER + '</head>', h)
    h = re.sub(r'(rastreador\.js\?v=)\w+', r'\g<1>bn1', h)
    h = h.replace(f'data-blog="{MODELO}"', f'data-blog="{n["slug"]}"', 1)

    corpo = n['corpo'].replace('{{video}}', video_html(n['video']))
    for i, f in enumerate(n['fotos'], 1):
        corpo = corpo.replace('{{foto%d}}' % i, foto_html(f))
    if '{{' in corpo:
        sys.exit('Marcador sem conteúdo em ' + n['slug'])
    partes = corpo.split('<h2>')  # primeiro banner no meio do texto, antes de um subtítulo
    meio = max(2, len(partes) // 2)
    corpo = '<h2>'.join(partes[:meio]) + banner(n['banners'][0], n) + '<h2>' + '<h2>'.join(partes[meio:])
    faq = ''.join(f'<details{" open" if i == 0 else ""}><summary>{e(q)}</summary><p>{e(r)}</p></details>' for i, (q, r) in enumerate(n['faq']))
    fontes = ''.join(f'<li><a href="{e(u)}" target="_blank" rel="noopener">{e(t)}</a></li>' for t, u in n['fontes'])
    leia = ''.join(cartao(o, '../../', 3, '../') for o in [x for x in todas if x['slug'] != n['slug']][:3])
    principal = (
        f'<main>\n<div class="wrap py-6"><nav class="mb-3 text-xs text-zinc-500" aria-label="Trilha"><a class="underline" href="../../">Início</a> › '
        f'<a class="underline" href="../">Blog</a> › {e(n["trilha"])}</nav><article class="guia texto gv-artigo bm-artigo"><span class="bm-tag">Notícias</span>'
        f'<h1>{e(n["titulo"])}</h1><p class="gv-autor">Por Equipe Marilândia • publicado em <time datetime="{publicado}">{data_br(n)}</time> • {minutos(n)} min de leitura</p>'
        f'<figure class="bl-capa bm-capa"><img src="{foto(n["capa"])}" alt="{e(n["alt"])}" width="1200" height="800" fetchpriority="high" decoding="async">'
        f'<figcaption>{e(n["alt"])}. Foto: Pexels.</figcaption></figure><p class="gv-resumo">{n["resumo"]}</p>\n{corpo}\n'
        f'{banner(n["banners"][1], n)}'
        f'<h2>Perguntas frequentes</h2><div class="gv-faq">{faq}</div><h2>Fontes</h2><ul>{fontes}</ul>'
        f'<p class="bl-leg">Fotos e vídeo ilustrativos, de banco de imagens.</p></article>'
        f'<section class="bm-leia" aria-labelledby="bmLeia"><h2 id="bmLeia">Leia também</h2><div class="bm-grade">{leia}</div></section></div>\n</main>')
    gravar(RAIZ / 'blog' / n['slug'] / 'index.html', troca(r'<main>.*?</main>', principal, h))


def indice(publicadas):
    """Recoloca os cartões das notícias no começo do blog, da mais nova para a mais antiga."""
    arq = RAIZ / 'blog' / 'index.html'
    h = ler(arq)
    if 'data-f="noticias"' not in h:
        h = h.replace('aria-pressed="true">Todos</button>', 'aria-pressed="true">Todos</button><button type="button" data-f="noticias" aria-pressed="false">Notícias</button>', 1)
    if 'application/rss+xml' not in h:
        h = h.replace('</head>', FEED + '</head>', 1)
    h = re.sub(r'<article class="bm-card" data-cat="noticias">.*?</article>', '', h, flags=re.S)
    if '<div class="bm-grade">' not in h:
        sys.exit('Grade do blog não encontrada')
    h = h.replace('<div class="bm-grade">', '<div class="bm-grade">' + ''.join(cartao(n, '../', 2) for n in publicadas), 1)
    m = re.search(r'(<script type="application/ld\+json">)(.*?)(</script>)', h, re.S)
    g = json.loads(m.group(2))
    blog = next(x for x in g['@graph'] if x['@type'] == 'Blog')
    urls = {f'{SITE}/blog/{n["slug"]}/' for n in publicadas}
    blog['blogPost'] = [{'@type': 'NewsArticle', 'headline': n['titulo'], 'url': f'{SITE}/blog/{n["slug"]}/', 'datePublished': n['data'],
                         'image': f'{SITE}/assets/img/blog/{n["capa"]}.webp'} for n in publicadas] + [p for p in blog['blogPost'] if p['url'] not in urls]
    gravar(arq, h[:m.start(2)] + ld(g) + h[m.end(2):])


def sitemap(novas):
    arq = RAIZ / 'sitemap.xml'
    t = ler(arq)
    base = f'{SITE}/blog/'
    dia = max(n['data'] for n in novas)
    t, k = re.subn(rf'(<loc>{re.escape(base)}</loc><lastmod>)[^<]*', rf'\g<1>{dia}', t, count=1)
    if k != 1:
        sys.exit('Blog não encontrado no sitemap')
    fim = t.index('</url>', t.index(f'<loc>{base}</loc>')) + len('</url>')
    linhas = ''.join(f'\n  <url><loc>{base}{n["slug"]}/</loc><lastmod>{n["data"]}</lastmod><priority>0.8</priority></url>'
                     for n in novas if f'{base}{n["slug"]}/' not in t)
    gravar(arq, t[:fim] + linhas + t[fim:])


def feed(publicadas):
    """blog/feed.xml: o Pinterest lê este arquivo e cria um Pin por notícia; o Google usa no botão Seguir."""
    data = lambda n: datetime.strptime(n['data'] + ' 08:00', '%Y-%m-%d %H:%M').replace(tzinfo=BRASILIA).strftime('%a, %d %b %Y %H:%M:%S %z')
    itens = ''
    for n in publicadas[:30]:
        url, img = f'{SITE}/blog/{n["slug"]}/', RAIZ / 'assets' / 'img' / 'blog' / f'{n["capa"]}.webp'
        src = f'{SITE}/assets/img/blog/{n["capa"]}.webp'
        itens += (f'<item><title>{e(n["titulo"])}</title><link>{url}</link><guid isPermaLink="true">{url}</guid><pubDate>{data(n)}</pubDate>'
                  f'<description>{e(n["descricao"])}</description><category>Notícias</category>'
                  f'<enclosure url="{src}" length="{img.stat().st_size}" type="image/webp"/>'
                  f'<media:content url="{src}" medium="image" type="image/webp" width="1200" height="800"/></item>\n')
    gravar(RAIZ / 'blog' / 'feed.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/" xmlns:atom="http://www.w3.org/2005/Atom">'
           f'<channel><title>Blog da Portas e Janelas Marilândia</title><link>{SITE}/blog/</link><description>Notícias e guias sobre portas e janelas.</description>'
           f'<language>pt-BR</language><atom:link href="{SITE}/blog/feed.xml" rel="self" type="application/rss+xml"/>\n{itens}</channel></rss>\n')


def resumo_ia():
    """Atualiza llms.txt e llms-full.txt, que as IAs leem."""
    sys.path.insert(0, str(RAIZ / 'scripts'))
    import gerar_llms as g
    atual = g.ler('llms.txt')
    cheio = g.montar(atual, completo=True).replace('# Portas e Janelas Marilândia', '# Portas e Janelas Marilândia (versão completa)', 1)
    gravar(RAIZ / 'llms.txt', g.montar(atual))
    gravar(RAIZ / 'llms-full.txt', cheio)


def main():
    hoje = datetime.now(BRASILIA).strftime('%Y-%m-%d')
    vencidas = sorted((n for n in (json.loads(ler(p)) for p in AGENDA.glob('*.json')) if n['data'] <= hoje),
                      key=lambda n: (n['data'], n.get('ordem', 0)), reverse=True)
    novas = [n for n in vencidas if '--refazer' in sys.argv or not (RAIZ / 'blog' / n['slug'] / 'index.html').exists()]
    print(f'{hoje}: {len(novas)} notícia(s) para publicar')
    for n in novas:
        print(' ', n['data'], n['slug'])
    if '--ver' in sys.argv or not novas:
        return
    for n in novas:
        pagina(n, vencidas)
    indice(vencidas)
    feed(vencidas)
    sitemap(novas)
    resumo_ia()


if __name__ == '__main__':
    main()
