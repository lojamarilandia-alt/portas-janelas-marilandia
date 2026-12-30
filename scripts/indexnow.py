#!/usr/bin/env python3
"""Avisa o Bing (e quem usa o IndexNow) sobre páginas novas ou alteradas. O Copilot e parte do ChatGPT buscam no Bing.

Uso:  python3 scripts/indexnow.py --tudo      (todas as páginas do sitemap)
      python3 scripts/indexnow.py --horas 25  (só as que mudaram nas últimas horas)
      acrescente --ver para listar sem enviar
"""
import json, re, subprocess, sys, urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
HOST = 'portasejanelasmarilandia.com.br'
CHAVE = '4678feed5183405f930532c6f531f0d3'
git = lambda *a: subprocess.run(['git', '-C', str(RAIZ), *a], capture_output=True, text=True, encoding='utf-8')
# trocar só o ?v= de um script não é mudança de conteúdo
limpo = lambda t: re.sub(r'\?v=\w+', '', t)


def mudadas(urls, horas):
    base = git('rev-list', '-1', f'--before={horas} hours ago', 'HEAD').stdout.strip()
    if not base:
        sys.exit('Histórico do git insuficiente: use fetch-depth: 0')
    nomes = set(git('-c', 'core.quotepath=false', 'diff', '--name-only', base, 'HEAD', '--', '*.html').stdout.splitlines())
    saida = []
    for u in urls:
        p = u.split(HOST, 1)[1].lstrip('/')
        arq = p + 'index.html' if p == '' or p.endswith('/') else p
        if arq in nomes and (RAIZ / arq).exists():
            if limpo(git('show', f'{base}:{arq}').stdout) != limpo((RAIZ / arq).read_text(encoding='utf-8')):
                saida.append(u)
    return saida


def main():
    urls = re.findall(r'<loc>([^<]+)</loc>', (RAIZ / 'sitemap.xml').read_text(encoding='utf-8'))
    if '--tudo' not in sys.argv:
        urls = mudadas(urls, int(sys.argv[sys.argv.index('--horas') + 1]) if '--horas' in sys.argv else 25)
    print(len(urls), 'página(s)')
    if '--ver' in sys.argv:
        print('\n'.join(urls))
    if '--ver' in sys.argv or not urls:
        return
    corpo = json.dumps({'host': HOST, 'key': CHAVE, 'keyLocation': f'https://{HOST}/{CHAVE}.txt', 'urlList': urls}).encode()
    r = urllib.request.Request('https://www.bing.com/indexnow', corpo, {'Content-Type': 'application/json; charset=utf-8'})
    with urllib.request.urlopen(r, timeout=30) as resp:
        print('IndexNow respondeu', resp.status)


if __name__ == '__main__':
    main()
