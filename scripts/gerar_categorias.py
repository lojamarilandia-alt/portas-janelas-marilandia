#!/usr/bin/env python3
"""Gera páginas de categoria a partir do catálogo (assets/js/dados.js), no mesmo modelo de categorias/portas-pivotantes.html.

Para pôr um produto novo numa categoria, acrescente o código dele na lista "ids" e rode:
  python3 scripts/gerar_categorias.py
Produto que saiu do catálogo é ignorado. Também atualiza o sitemap.xml.
"""
import datetime, html, json, os, re, subprocess, urllib.parse

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(RAIZ)
SITE = 'https://portasejanelasmarilandia.com.br/'
FORA = [("Portas de Madeira", "categorias/portas-de-madeira.html"), ("Portas Pivotantes", "categorias/portas-pivotantes.html"),
        ("Portas de Aço", "categorias/portas-de-aco-e-basculantes.html"), ("Janelas de Alumínio", "categorias/janelas-de-aluminio.html"),
        ("Janelas de Madeira", "janelas-de-madeira/")]
ENTREGA = ("Vocês entregam e instalam?", "Sim. Em Minas Gerais a entrega é feita com veículos da própria loja; para outros estados, por transportadora. O frete é informado pelo WhatsApp. A loja também tem montador próprio, que atende todo o estado de Minas Gerais.")
INCLUSO = "Os itens inclusos mudam de um modelo para outro. Confira a lista na página do produto ou pergunte pelo WhatsApp antes de fechar o pedido."
MEDIR = "Meça a largura e a altura do vão em três pontos e considere sempre a menor medida. Mande as medidas e uma foto pelo WhatsApp que a loja confere antes da compra."

CATS = json.load(open(os.path.join(RAIZ, 'scripts', 'categorias.json'), encoding='utf-8'))


def catalogo():
    js = r"""const s=require('fs').readFileSync('assets/js/dados.js','utf8'),b=require('fs').readFileSync('assets/js/beneficios.js','utf8');
const vm=require('vm');const P=vm.runInNewContext(s.slice(s.indexOf('const P ='),s.indexOf('\nconst AMB')).replace('const P =','P =')+';P');
const w={};try{vm.runInNewContext(b,{window:w,document:{addEventListener(){},querySelectorAll:()=>[],readyState:'loading'},addEventListener(){}})}catch(e){}
console.log(JSON.stringify([P,w]))"""
    return json.loads(subprocess.run(['node', '-e', js], capture_output=True, text=True, check=True).stdout)


def brl(x):
    return 'R$ ' + f'{x:,.2f}'.replace(',', 'X').replace('.', ',').replace('X', '.')


def zap(t):
    return 'https://wa.me/5531972592933?text=' + urllib.parse.quote(t, safe='')


def ld(o):
    return json.dumps(o, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')


def card(p, w):
    e, f, u, k = html.escape, p['f'], '../' + p['u'], p['k']
    k4 = re.sub(r'-card\.webp$', '-card-400.webp', k)
    fonte = f'srcset="../{k4} 400w, ../{k} 720w" sizes="(min-width:768px) 25vw, 46vw" ' if k4 != k and os.path.exists(k4) else ''
    ben, dif = w.get('BENEFICIOS', {}).get(f), w.get('DIFERENCIAIS', {}).get(f)
    linha = f'<p class="bn" data-bn="{f}">{e(ben)}</p>' if ben else ''
    linha += f'<p class="df" data-df="{f}">{e(dif)}</p>' if dif else ''
    precos = [v['p'] for v in p['v']]
    m = min(precos)
    valor = (f'<p class="text-xs text-zinc-500">{"A partir de" if len(set(precos)) > 1 else "Preço"}</p><p class="text-xl font-extrabold">{brl(m)}</p>'
             if m else '<p class="text-xl font-extrabold">Preço sob consulta</p>')
    return (f'<article class="flex min-w-0 flex-col rounded-xl border-2 border-transparent bg-white p-3 hover:border-marca"><a href="{u}" data-modal="{f}">'
            f'<img src="../{k}" {fonte}alt="{e(p["t"])}" width="720" height="720" loading="lazy" decoding="async" class="aspect-square h-auto w-full rounded-lg object-cover"></a>'
            f'<h3 class="mt-2 text-sm font-bold leading-snug"><a class="hover:underline" href="{u}" data-modal="{f}">{e(p["t"])}</a></h3>{linha}'
            f'<div class="mt-auto pt-3">{valor}<a class="btn mt-2 w-full bg-acao text-white" href="{u}">Ver detalhes</a></div></article>')


def main():
    P, w = catalogo()
    P = {p['f']: p for p in P}
    T = open('categorias/portas-pivotantes.html', encoding='utf-8').read()
    nav = [(c['nome'], c['arq'].replace('index.html', '')) for c in CATS] + FORA
    mapa = open('sitemap.xml', encoding='utf-8').read()
    hoje = datetime.date.today().isoformat()
    icos = re.findall(r'<span class="bx-bola">(<svg.*?</svg>)</span>', T, re.S)
    ico_zap = re.search(r'bx-verde"[^>]*>(<svg.*?</svg>)', T, re.S)[1]
    endereco = re.search(r'<a class="bx-endereco".*?</a>', T, re.S)[0]
    for c in CATS:
        itens = [P[i] for i in c['ids'] if i in P]
        # produto todo esgotado vai para o fim
        itens.sort(key=lambda p: all(v.get('e') == 0 for v in p['v']))
        url, n, e = SITE + c['arq'].replace('index.html', ''), len(itens), html.escape
        titulo, desc = c['title'] + ' | Marilândia', c['desc']
        foto = SITE + itens[0]['i'][0]
        faq = [(q, {'INCLUSO': INCLUSO, 'MEDIR': MEDIR}.get(a, a)) for q, a in c['faq']] + [ENTREGA]
        g = json.loads(re.search(r'<script type="application/ld\+json">(\{"@context":"https://schema.org","@graph".*?)</script>', T, re.S)[1])
        loja = [x for x in g['@graph'] if x['@type'] == 'HomeAndConstructionBusiness']
        g['@graph'] = [
            {"@type": "CollectionPage", "@id": url, "url": url, "name": c['h1'] + ' em BH', "description": desc, "inLanguage": "pt-BR", "mainEntity": {"@id": url + '#lista'}},
            {"@type": "ItemList", "@id": url + '#lista', "numberOfItems": n, "itemListElement": [
                {"@type": "ListItem", "position": i, "name": p['t'], "url": SITE + p['u']} for i, p in enumerate(itens, 1)]},
            {"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": 1, "name": "Início", "item": SITE},
                {"@type": "ListItem", "position": 2, "name": c['nome'], "item": url}]}] + loja
        fq = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]}
        s = T
        velho_t = re.search(r'<title>(.*?)</title>', T)[1]
        velha_d = re.search(r'name="description" content="(.*?)"', T)[1]
        velha_f = re.search(r'og:image" content="(.*?)"', T)[1]
        cab, corpo = s.split('</head>', 1)
        blocos = re.findall(r'<script type="application/ld\+json">.*?</script>', cab, re.S)
        cab = cab.replace(blocos[0], '<script type="application/ld+json">' + ld(g) + '</script>').replace(blocos[1], '<script type="application/ld+json">' + ld(fq) + '</script>')
        cab = cab.replace(velho_t, e(titulo)).replace(velha_d, e(desc)).replace(velha_f, foto).replace(SITE + 'categorias/portas-pivotantes.html', url)
        vant = ''.join(f'<div><span class="bx-bola">{icos[i]}</span><div class="min-w-0"><h2>{e(a)}</h2><p>{e(b)}</p></div></div>' for i, (a, b) in enumerate(c['vant']))
        pills = ''.join(f'<a class="pill" href="../{u}">{e(m)}</a>' for m, u in nav if m != c['nome'])
        ico_guia = re.search(r'bx-contorno"[^>]*>(<svg.*?</svg>)', T, re.S)[1]
        guia = f'<a class="bx-btn bx-contorno" href="../{c["guia"][0]}">{ico_guia}{e(c["guia"][1])}</a>' if c.get('guia') else ''
        miolo = f'''<main>
<div class="wrap py-6"><nav class="mb-3 text-xs text-zinc-500" aria-label="Trilha"><a class="underline" href="../">Início</a> › {e(c["nome"])}</nav>
<section class="bx-cat" aria-labelledby="tit-cat"><div class="bx-cat-topo"><div class="min-w-0"><span class="bx-selo bx-selo-ouro">{e(c["nome"])} • {n} opções</span><h1 id="tit-cat">{e(c["h1"])} <span data-geo="frase-com-preposicao">em BH</span></h1>
<p>{e(c["intro"])}</p></div>
{endereco}</div>
<div class="bx-vantagens">{vant}</div>
<div class="bx-acoes"><a class="bx-btn bx-verde" href="{zap("Olá! Quero ajuda para escolher: " + c["nome"])}" target="_blank" rel="noopener">{ico_zap}Pedir ajuda no WhatsApp</a>{guia}</div></section>
<h2 class="mb-3 text-lg font-extrabold">Produtos: {e(c["nome"])}</h2><div class="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-4">{"".join(card(p, w) for p in itens)}</div>
<h2 class="mb-3 mt-8 text-lg font-extrabold">Outras categorias</h2><div class="flex flex-wrap gap-2">{pills}</div></div>
<section class="wrap pb-8 guia texto" aria-labelledby="faq-cat"><h2 id="faq-cat">Perguntas frequentes</h2><div class="gv-faq">{"".join(f"<details{' open' if i == 0 else ''}><summary>{e(q)}</summary><p>{e(a)}</p></details>" for i, (q, a) in enumerate(faq))}</div></section>
</main>'''
        corpo = re.sub(r'<main>.*?</main>', lambda _: miolo, corpo, flags=re.S)
        with open(c['arq'], 'w', encoding='utf-8', newline='') as f:
            f.write(cab + '</head>' + corpo)
        linha = f'  <url><loc>{url}</loc><lastmod>{hoje}</lastmod><priority>0.9</priority></url>'
        if f'<loc>{url}</loc>' in mapa:
            mapa = re.sub(r'(<loc>' + re.escape(url) + r'</loc><lastmod>)[^<]*', r'\g<1>' + hoje, mapa)
        else:
            mapa = mapa.replace('</urlset>', linha + '\n</urlset>')
        print(f'{c["arq"]}: {n} produtos; fora do catálogo: {[i for i in c["ids"] if i not in P]}; título {len(titulo)}, descrição {len(desc)}')
    with open('sitemap.xml', 'w', encoding='utf-8', newline='') as f:
        f.write(mapa)

    import resumo_ia
    resumo_ia.aplicar()

if __name__ == '__main__':
    main()
