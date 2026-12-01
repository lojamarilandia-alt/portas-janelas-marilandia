# Publica a página completa do produto nos endereços da loja antiga que o Google Merchant Center ainda acessa.
# Rodar na raiz do site sempre que mudar preço, foto ou texto desses produtos: python3 -I ferramentas/paginas_antigas.py .
import os, re, sys, json, urllib.parse
os.chdir(sys.argv[1])
# endereço antigo: (produto atual, {código da variante antiga: opção a marcar})
MAPA = {
    'porta-de-madeira-macica-angelim': ('porta-de-madeira-macica-angelim-diagonal', {'915095917': '82x210'}),
    'alisar-interno-e-externo-angelim': ('alisar-madeira-angelim', {'665469552': '5cm', '665469557': '7cm'}),
    'cola-sapateiro-adesivo-de-contato': ('cola-de-sapateiro-750g', {}),
    'cola-contato-standard-sem-tolueno-75g': ('cola-de-contato', {'665475609': '75g'}),
    'porta-macica-tauari-big-brother': ('porta-macica-tauari-big-brother-82', {}),
    'porta-macica-tauari-diagonal': ('porta-macica-tauari-diagonal-82', {}),
    'dobradica-solufer-c-anel': ('dobradica-solufer', {'665481824': 'Com anel'}),
    'espuma-expansiva-500ml': ('espuma-expansiva-500ml', {}),
    'janela-de-aluminio-veneziana-com-vidro-e-com-grade-6-folhas': ('janela-aluminio-6-folhas-veneziana-c-grade', {'670328535': '100x120', '670328537': '100x150'}),
    'maximo-ar-de-aluminio-branco': ('vitro-maxi-ar-branco', {'671212827': '50x50', '671212826': '60x60'}),
    'porta-lambril-black-fechada-sem-vidro': ('porta-lambril-black-fechada-sem-vidro', {}),
}
def absoluto(m):
    atr, v = m.group(1), m.group(2)
    if re.match(r'(#|/|[a-z][a-z0-9+.-]*:)', v, re.I) or not v: return m.group(0)
    return f'{atr}="{urllib.parse.urljoin("/produtos/pagina.html", v)}"'
n = 0
for antigo, (atual, variantes) in MAPA.items():
    pagina = open(f'produtos/{atual}.html', encoding='utf-8').read()
    for opcao in variantes.values():
        assert f'data-po="{opcao}"' in pagina, (atual, opcao)
    pagina = pagina.replace('data-base="../"', 'data-base="/"', 1)
    pagina = re.sub(r'\b(href|src)="([^"]*)"', absoluto, pagina)
    if variantes:
        js = ('<script>addEventListener("load",function(){var o=' + json.dumps(variantes) +
              '[new URLSearchParams(location.search).get("variant")];if(o){var b=document.querySelector(\'[data-po="\'+o+\'"]\');if(b)b.click()}})</script>')
        pagina = pagina.replace('</body>', js + '</body>', 1)
    for pasta in (f'produtos/{antigo}', f'us/products/{antigo}'):
        os.makedirs(pasta, exist_ok=True)
        open(f'{pasta}/index.html', 'w', encoding='utf-8').write(pagina)
        n += 1
print('páginas antigas geradas', n)
