# Publica a página completa do produto nos endereços da loja antiga que o Google Merchant Center ainda acessa.
# Rodar na raiz do site sempre que mudar preço, foto ou texto desses produtos: python3 -I ferramentas/paginas_antigas.py .
import os, re, sys, json, urllib.parse
os.chdir(sys.argv[1])
# endereço antigo: (produto atual, {código da variante antiga: opção a marcar})
MAPA = {
    'porta-de-madeira-angelim-macica': ('porta-de-madeira-macica-angelim-diagonal', {'915095917': '82x210'}),
    'dobradica-solufer-simples': ('dobradica-solufer', {'665480500': 'Simples'}),
    'maxim-ar-aluminio-preto-linha-25-premium': ('vitro-maxi-ar-preto', {'671154203': '60x60 alumínio'}),
    'porta-de-madeira-macica-angelim': ('porta-de-madeira-macica-angelim-diagonal', {'915095917': '82x210'}),
    'alisar-interno-e-externo-angelim': ('alisar-madeira-angelim', {'665469552': '5cm', '665469557': '7cm'}),
    'cola-sapateiro-adesivo-de-contato': ('cola-de-sapateiro-750g', {}),
    'cola-contato-standard-sem-tolueno-75g': ('cola-de-contato', {'665475609': '75g'}),
    'porta-macica-tauari-big-brother': ('porta-macica-tauari-big-brother-82', {}),
    'porta-macica-tauari-diagonal': ('porta-macica-tauari-diagonal-82', {}),
    'dobradica-solufer-c-anel': ('dobradica-solufer', {'665481824': 'Com anel'}),
    'espuma-expansiva-500ml': ('espuma-expansiva-500ml', {}),
    'janela-de-aluminio-veneziana-com-vidro-e-com-grade-6-folhas': ('janela-branca-veneziana-6-folhas-com-vidro-e-grade', {'670328535': '100x120', '670328537': '100x150'}),
    'janela-branca-veneziana-c-vidro-c-grade-6-folhas': ('janela-branca-veneziana-6-folhas-com-vidro-e-grade', {'670328535': '100x120', '670328537': '100x150'}),
    'janela-lambril-branca-sem-vidro': ('janela-lambril-branca-sem-vidro', {'671149061': '100x120', '671149059': '100x150'}),
    'kit-135-rodinato-para-porta-de-correr-madeira-80k-inteiro-2m': ('kit-para-porta-de-correr', {'671332848': 'Com porta 82cm', '671332851': 'Com porta 92cm', '671332853': 'Com porta 100cm'}),
    'porta-lambril-branca-c-macaneta': ('porta-pivotante-lambril-branca-com-puxador', {'671191580': '210x100', '671191582': '210x120'}),
    'porta-lambril-pivoltante': ('porta-pivotante-lambril-branca-com-puxador', {'671191580': '210x100', '671191582': '210x120'}),
    'porta-lambril-com-vidro-fume': ('porta-lambril-com-vidro-fume', {'671194563': '210x80', '671194566': '210x90'}),
    'porta-lambril-aluminio-branco-linha-25-premium': ('porta-e-marco-de-aluminio', {'1556876861': '60cm', '1556876860': '60cm', '1023847176': '70cm', '1023847165': '70cm', '1121960976': '80cm', '1121960961': '80cm'}),
    'porta-pivotante-toquio-arco-p-vidro-montada-em-madeira-macica-cedro-arana-casmavi': ('porta-pivotante-toquio-arco-cedro-arana', {'683079987': '210x82', '683079989': '210x92', '683079990': '210x100'}),
    'alcapao-metalon': ('alcapao-metalon', {'665473076': '60x60', '665473078': '60x80'}),
    'porta-lisa-com-primer-montada-com-batente-16-cm-e-fechadura': ('porta-lisa-com-primer-batente-16cm', {'677226761': '65x214', '677226763': '75x214'}),
    'porta-de-abrir-mista-com-postigo-grade-linha-universal-brasil': ('porta-mista-com-postigo-e-grade', {'1246021119': 'Sob consulta'}),
    'janela-de-aco-veneziana-6-folhas-com-grade': ('janela-branca-veneziana-6-folhas-com-vidro-e-grade', {'670351510': '100x120', '670351512': '100x150'}),
    'porta-de-aluminio-e-grade': ('porta-aluminio-social-brilhante-completa', {'671178631': '210x86'}),
    'maximo-ar-de-aluminio-branco': ('vitro-maxi-ar-branco', {'671212827': '50x50', '671212826': '60x60'}),
    'porta-lambril-black-fechada-sem-vidro': ('porta-lambril-black-fechada-sem-vidro', {}),
}
# endereço antigo que atende dois produtos: as variantes abaixo são levadas para a subpasta "consulta/"
DESVIO = {
    'janela-de-aco-veneziana-6-folhas-com-grade': ('janela-de-aco-veneziana-6-folhas-com-grade', {'1557036398': '100x100', '670351514': '100x200'}),
}
def absoluto(m):
    atr, v = m.group(1), m.group(2)
    if re.match(r'(#|/|[a-z][a-z0-9+.-]*:)', v, re.I) or not v: return m.group(0)
    return f'{atr}="{urllib.parse.urljoin("/produtos/pagina.html", v)}"'
n = 0
def gerar(antigo, atual, variantes, sub='', desvio=()):
    global n
    pagina = open(f'produtos/{atual}.html', encoding='utf-8').read()
    for opcao in variantes.values():
        assert f'data-po="{opcao}"' in pagina, (atual, opcao)
    pagina = pagina.replace('data-base="../"', 'data-base="/"', 1)
    pagina = re.sub(r'\b(href|src)="([^"]*)"', absoluto, pagina)
    if variantes:
        js = ('<script>addEventListener("load",function(){var o=' + json.dumps(variantes) +
              '[new URLSearchParams(location.search).get("variant")];if(o){var b=document.querySelector(\'[data-po="\'+o+\'"]\');if(b)b.click()}})</script>')
        pagina = pagina.replace('</body>', js + '</body>', 1)
    if desvio:
        js = ('<script>if(' + json.dumps(list(desvio)) + '.indexOf(new URLSearchParams(location.search).get("variant"))>-1)'
              f'location.replace("/produtos/{antigo}/consulta/"+location.search)</script>')
        pagina = pagina.replace('<head>', '<head>' + js, 1)
    for pasta in (f'produtos/{antigo}{sub}', f'us/products/{antigo}{sub}'):
        os.makedirs(pasta, exist_ok=True)
        open(f'{pasta}/index.html', 'w', encoding='utf-8').write(pagina)
        n += 1
for antigo, (atual, variantes) in MAPA.items():
    gerar(antigo, atual, variantes, desvio=DESVIO.get(antigo, ('', {}))[1])
for antigo, (atual, variantes) in DESVIO.items():
    gerar(antigo, atual, variantes, sub='/consulta')
print('páginas antigas geradas', n)
