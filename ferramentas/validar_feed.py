#!/usr/bin/env python3
"""Confere o feed-google.xml contra as páginas do site (rodar na raiz do repositório).

Verifica: preço do feed = preço da página, página e imagem existem, imagem >= 500x500,
canonical = link do feed, identifier_exists presente. Termina com código 1 se achar problema.
"""
import re, sys, os

feed = open('feed-google.xml', encoding='utf8').read()
itens = re.findall(r'<item>.*?</item>', feed, re.S)
try:
    from PIL import Image
except ImportError:
    Image = None
base = 'https://portasejanelasmarilandia.com.br/'
problemas = 0
for it in itens:
    g = lambda t: (re.search(rf'<g:{t}>([^<]*)<', it) or [None, ''])[1]
    pid, link, img = g('id'), g('link'), g('image_link')
    preco = g('price').split()[0]
    p = []
    pg = link.replace(base, '')
    if not os.path.exists(pg):
        p.append('página inexistente')
    else:
        h = open(pg, encoding='utf8').read()
        low = re.search(r'"lowPrice":"([\d.]+)"', h) or re.search(r'"price":"([\d.]+)"', h)
        if low and float(low[1]) != float(preco):
            p.append(f'preço página {low[1]} x feed {preco}')
        c = re.search(r'rel="canonical" href="([^"]*)"', h)
        if not c or c[1] != link:
            p.append('canonical diferente do link do feed')
    ip = img.replace(base, '')
    if not os.path.exists(ip):
        p.append('imagem inexistente')
    elif Image and min(Image.open(ip).size) < 500:
        p.append('imagem menor que 500x500')
    if '<g:identifier_exists>no<' not in it:
        p.append('sem identifier_exists')
    if p:
        problemas += 1
        print(pid, '; '.join(p))

# feed local (inventário da loja do Tirol)
STORE = '04203847500375120729'
loc = open('feed-local.xml', encoding='utf8').read()
litens = re.findall(r'<item>.*?</item>', loc, re.S)
ref = {re.search(r'<g:id>([^<]*)', i)[1]: re.search(r'<g:price>([^<]*)', i)[1] for i in itens}
vistos = set()
for it in litens:
    g = lambda t: (re.search(rf'<g:{t}>([^<]*)<', it) or [None, ''])[1]
    pid = g('id')
    p = []
    if g('store_code') != STORE: p.append('store_code diferente')
    if pid not in ref: p.append('id não existe no feed principal')
    elif g('price') != ref[pid]: p.append(f"preço {g('price')} x feed {ref[pid]}")
    if g('availability') != 'in_stock': p.append('availability != in_stock')
    if pid in vistos: p.append('id repetido')
    vistos.add(pid)
    if p:
        problemas += 1
        print('local', pid, '; '.join(p))
for pid in ref:
    if pid not in vistos:
        problemas += 1
        print('local', pid, 'ausente no feed-local.xml')
print(f'{len(itens)} itens, {len(litens)} itens no feed local, {problemas} com problema')
sys.exit(1 if problemas else 0)
