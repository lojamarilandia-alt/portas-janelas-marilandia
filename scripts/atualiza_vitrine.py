#!/usr/bin/env python3
"""Atualiza a lista ACESSADOS da vitrine "Mais Acessados" a partir de um CSV de cliques por página.

Aceita o export de Páginas do Search Console (ou de Páginas de destino do Google Analytics):
uma coluna com o endereço da página e uma coluna com cliques (ou visualizações).
Uso: python3 scripts/atualiza_vitrine.py dados/arquivo.csv
"""
import csv, datetime, html, re, sys, unicodedata
from urllib.parse import urlparse

RAIZ = __file__.rsplit('/scripts/', 1)[0]
FEED = RAIZ + '/feed-google.xml'
DESTAQUES = RAIZ + '/assets/js/destaques.js'
TOP = 10
MINIMO = 6

def normaliza(t):
    t = unicodedata.normalize('NFKD', t.lower()).encode('ascii', 'ignore').decode()
    palavras = [w for w in re.split(r'[^a-z0-9]+', t) if w and w not in ('de', 'da', 'do', 'em', 'com', 'e', 'a', 'o')]
    return ' '.join(palavras)

def carrega_feed():
    s = open(FEED, encoding='utf-8').read()
    mapa = {}
    for it in re.findall(r'<item>(.*?)</item>', s, re.S):
        pid = (re.search(r'<g:item_group_id>(.*?)</g:item_group_id>', it) or re.search(r'<g:id>(.*?)</g:id>', it)).group(1)
        lk = re.search(r'<g:link>(.*?)</g:link>', it, re.S) or re.search(r'<link>(.*?)</link>', it, re.S)
        titulo = html.unescape(re.search(r'<g:title>(.*?)</g:title>', it, re.S).group(1))
        mapa[urlparse(html.unescape(lk.group(1).strip())).path.rstrip('/')] = (pid, titulo)
    return mapa

def colunas(cabecalho):
    pagina = next((i for i, c in enumerate(cabecalho) if re.search(r'p[áa]g|page|url', c, re.I)), None)
    valor = next((i for i, c in enumerate(cabecalho) if re.search(r'clique|click|visualiza|view', c, re.I)), None)
    if pagina is None or valor is None:
        sys.exit('Não encontrei as colunas de página e de cliques/visualizações no CSV.')
    return pagina, valor

def le_csv(caminho):
    with open(caminho, encoding='utf-8-sig', newline='') as f:
        amostra = f.read(2048); f.seek(0)
        dialeto = csv.Sniffer().sniff(amostra, delimiters=',;\t')
        linhas = list(csv.reader(f, dialeto))
    cab = linhas[0]
    ip, iv = colunas(cab)
    out = []
    for l in linhas[1:]:
        if len(l) <= max(ip, iv): continue
        try: v = int(re.sub(r'[^0-9]', '', l[iv]) or 0)
        except ValueError: continue
        out.append((l[ip].strip(), v))
    return out

def main():
    if len(sys.argv) < 2: sys.exit('Informe o CSV.')
    caminho = sys.argv[1]
    feed = carrega_feed()
    por_produto = {}
    for url, valor in le_csv(caminho):
        path = urlparse(url).path.rstrip('/')
        if path not in feed: continue
        pid, titulo = feed[path]
        chave = normaliza(titulo)
        if chave not in por_produto or por_produto[chave][1] < valor:
            por_produto[chave] = (pid, valor, titulo)
    ranking = sorted((v for v in por_produto.values() if v[1] > 0), key=lambda x: -x[1])[:TOP]
    if len(ranking) < MINIMO:
        sys.exit(f'Só {len(ranking)} produtos com cliques no CSV; a lista não foi alterada (mínimo {MINIMO}).')
    ids = [r[0] for r in ranking]
    s = open(DESTAQUES, encoding='utf-8').read()
    nova = 'const ACESSADOS = [' + ', '.join(f'"{i}"' for i in ids) + '];'
    s, n = re.subn(r'const ACESSADOS = \[.*?\];', nova, s, count=1, flags=re.S)
    if n != 1: sys.exit('Não achei a linha ACESSADOS em destaques.js.')
    hoje = datetime.date.today().isoformat()
    s, _ = re.subn(r'ACESSADOS = produtos.*?\n', f'ACESSADOS = produtos com mais cliques no Google (Search Console), atualizados em {hoje} a partir de {caminho.rsplit("/",1)[-1]}, em ordem.\n', s, count=1, flags=re.S)
    open(DESTAQUES, 'w', encoding='utf-8').write(s)
    for pid, v, t in ranking: print(f'{pid}  {v:>6}  {t}')
    print('Lista atualizada com', len(ids), 'produtos.')

if __name__ == '__main__':
    main()
