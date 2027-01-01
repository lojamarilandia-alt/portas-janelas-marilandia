#!/usr/bin/env python3
"""Ajuste de título e descrição do Google (o que o Yoast faz no WordPress).

Produtos: monta título (até 60 caracteres) e descrição (120 a 160) a partir do catálogo assets/js/dados.js.
Outras páginas: usa os textos de scripts/seo_paginas.json. Atualiza também Facebook/WhatsApp (og) e Twitter.
Rode depois de cadastrar produtos:  python3 scripts/ajustar_seo.py
"""
import html, json, os, re, subprocess
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

JS = r"""const s=require('fs').readFileSync('assets/js/dados.js','utf8');
const P=require('vm').runInNewContext(s.slice(s.indexOf('const P ='),s.indexOf('\nconst AMB')).replace('const P =','P =')+';P');console.log(JSON.stringify(P))"""
FINAIS = ["Pronta entrega em BH e envio para todo o Brasil. Veja fotos, medidas e preço.",
          "Pronta entrega em BH e envio para o Brasil. Veja medidas e preço.",
          "Pronta entrega em BH e envio para todo o Brasil.", "Pronta entrega em BH. Veja medidas e preço.",
          "Pronta entrega em BH."]


# Produtos com título próprio no Google. {preco} vira o menor preço do catálogo, então nunca fica desatualizado.
PROPRIOS = json.load(open('scripts/seo_produtos.json', encoding='utf-8'))


def com_preco(p, texto):
    menor = min((v['p'] for v in p['v'] if v['p']), default=0)
    if not menor:
        return None
    inteiro = float(menor).is_integer()
    valor = f'{menor:,.0f}' if inteiro else f'{menor:,.2f}'
    return texto.replace('{preco}', 'R$ ' + valor.replace(',', 'X').replace('.', ',').replace('X', '.'))


def titulo(p):
    proprio = PROPRIOS.get(p['h'], {}).get('t')
    if proprio and com_preco(p, proprio):
        return com_preco(p, proprio)
    t = p['t'].strip()
    for fim in (' em BH | Marilândia', ' | Marilândia', ''):
        if len(t + fim) <= 60:
            return t + fim
    return t


def descricao(p):
    if PROPRIOS.get(p['h'], {}).get('d'):
        return PROPRIOS[p['h']]['d']
    r = (p.get('r') or '').strip()
    if len(r) < 60:      # texto curto demais: começa pelo nome
        r = p['t'] + ('. ' + r if r and r.lower().rstrip('.') not in p['t'].lower() else '')
    r = r.rstrip()
    if r[-1] not in '.!?':
        r += '.'
    sem_preco = not any(v['p'] for v in p['v'])
    for fim in FINAIS:
        if sem_preco:
            fim = fim.replace('Veja fotos, medidas e preço.', 'Consulte o preço no WhatsApp.').replace('Veja medidas e preço.', 'Consulte o preço no WhatsApp.')
        if len(r) + 1 + len(fim) <= 158:
            return r + ' ' + fim
    return r


def aplicar(arq, t=None, d=None):
    s = open(arq, encoding='utf-8', newline='').read()
    cab, resto = s.split('</head>', 1)
    o = cab
    e = lambda x: html.escape(x, quote=True)
    if t:
        cab = re.sub(r'<title>.*?</title>', lambda _: f'<title>{html.escape(t, quote=False)}</title>', cab, count=1, flags=re.S)
        cab = re.sub(r'((?:property|name)="(?:og:title|twitter:title|twitter:image:alt)" content=")[^"]*', lambda m: m[1] + e(t), cab)
    if d:
        cab = re.sub(r'((?:property|name)="(?:description|og:description|twitter:description)" content=")[^"]*', lambda m: m[1] + e(d), cab)
    if cab != o:
        open(arq, 'w', encoding='utf-8', newline='').write(cab + '</head>' + resto)
        return 1
    return 0


def aplicar_proprios(P):
    """Chamado na publicação do painel: mantém o preço do título igual ao do catálogo."""
    return [p['u'] + 'index.html' for p in P if p['h'] in PROPRIOS and p['u'].endswith('/')
            and os.path.exists(p['u'] + 'index.html') and aplicar(p['u'] + 'index.html', titulo(p), descricao(p))]


if __name__ == '__main__':
    P = json.loads(subprocess.run(['node', '-e', JS], capture_output=True, text=True, check=True).stdout)
    n = vistos = 0
    usados = {}
    for p in P:
        arq = p['u'] + 'index.html' if p['u'].endswith('/') else p['u']
        if not os.path.exists(arq):
            continue
        t, d = titulo(p), descricao(p)
        if d in usados:      # nunca duas descrições iguais
            d = p['t'] + '. ' + FINAIS[1]
        usados[d] = p['f']
        n += aplicar(arq, t, d); vistos += 1
    outras = json.load(open('scripts/seo_paginas.json', encoding='utf-8'))
    m = sum(aplicar(a, x.get('t'), x.get('d')) for a, x in outras.items())
    print(f'produtos: {n} de {vistos} alterados; outras páginas: {m} de {len(outras)}')
