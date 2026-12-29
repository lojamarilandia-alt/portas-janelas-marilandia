#!/usr/bin/env python3
"""Resumo, tabela de preços e a pergunta "Quanto custa...?" nas páginas de categoria (para Google e IAs).

Os preços e medidas vêm de assets/js/dados.js e a lista de produtos vem dos cartões da própria página.
Pode rodar quantas vezes quiser; a data só muda quando algum preço, medida ou texto muda.
O publicar_catalogo.py e o gerar_categorias.py chamam esta rotina no fim.
Uso:  python3 scripts/resumo_ia.py
"""
import datetime, html, json, os, re, subprocess

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://portasejanelasmarilandia.com.br/'
INI, FIM = '<!-- resumo-ia -->', '<!-- /resumo-ia -->'
C = 'categorias/'
# página: (pergunta, nome no plural para o título da tabela, resumo)
CATS = {
    C + 'portas-de-madeira.html': ('Quanto custa uma porta de madeira?', 'portas de madeira', 'Porta de madeira pode ser maciça, semioca, frisada ou vendida em kit com batente. Para quarto e sala, a semioca costuma bastar. Confira se o preço é só da folha ou do conjunto com marco, dobradiças e fechadura.'),
    C + 'portas-pivotantes.html': ('Quanto custa uma porta pivotante?', 'portas pivotantes', 'A porta pivotante gira em um eixo afastado da borda e permite uma entrada mais larga. Há modelos em alumínio lambril, que pede pouca manutenção, e em madeira, que precisa de verniz ou pintura.'),
    C + 'janelas-de-aluminio.html': ('Quanto custa uma janela de alumínio?', 'janelas de alumínio', 'A janela de alumínio não enferruja e é fácil de limpar. A de vidro liso clareia mais, a veneziana controla a luz do quarto e a com grade reforça a proteção do vão.'),
    C + 'portas-de-aco-e-basculantes.html': ('Quanto custa uma porta de aço?', 'portas de aço e basculantes', 'A porta de aço é firme e serve para entrada, cozinha e área de serviço, com a pintura sempre em dia para evitar ferrugem. O basculante ventila banheiro e cozinha ocupando pouco espaço.'),
    C + 'batentes-e-alisares.html': ('Quanto custa um batente de porta?', 'batentes, alisares e filetes', 'Batente e marco são a mesma peça: o contorno fixado no vão, que recebe a porta. O alisar é o acabamento que cobre a fresta entre o batente e a parede. Escolha o batente pela largura da parede.'),
    C + 'fechaduras.html': ('Quanto custa uma fechadura para porta?', 'fechaduras', 'Porta externa pede fechadura com chave, banheiro usa fechadura própria e porta de correr usa bico de papagaio ou modelo específico. Antes de comprar, confira a espessura da porta e o furo que já existe.'),
    C + 'janelas-com-grade.html': ('Quanto custa uma janela com grade?', 'janelas com grade', 'A janela com grade já vem com a proteção no conjunto e pode ficar aberta para ventilar. O alumínio não enferruja; o aço é robusto e precisa de pintura em dia.'),
    C + 'janelas-de-aco.html': ('Quanto custa uma janela de aço?', 'janelas de aço', 'A janela de aço, também chamada de janela de ferro, é firme e comum em quartos e em vãos que pedem grade. Precisa de pintura em dia, com retoque rápido dos riscos, para não enferrujar.'),
    C + 'kit-porta-pronta.html': ('Quanto custa um kit porta pronta?', 'kits porta pronta', 'O kit porta pronta traz folha e batente no mesmo conjunto, com menos ajuste na obra do que comprar separado. Confira em cada modelo se alisar, dobradiças e fechadura estão incluídos.'),
    C + 'portas-de-correr.html': ('Quanto custa uma porta de correr?', 'portas de correr', 'A porta de correr desliza na lateral e não precisa de área livre para abrir. A de uma folha atende banheiro e cozinha; as de duas, três e quatro folhas são para varanda, sala e vãos largos.'),
    C + 'portas-de-entrada.html': ('Quanto custa uma porta de entrada?', 'portas de entrada', 'Para a entrada da casa, o alumínio pede pouca manutenção e a madeira maciça precisa de verniz e proteção contra sol e chuva. Modelos com postigo deixam ver quem chegou sem abrir a porta.'),
    C + 'portas-para-banheiro.html': ('Quanto custa uma porta para banheiro?', 'portas para banheiro', 'Alumínio e PVC são os materiais mais práticos para banheiro, porque não enferrujam. Em banheiro pequeno, a porta de correr, camarão ou sanfonada libera espaço.'),
    C + 'puxadores-e-dobradicas.html': ('Quanto custa um puxador para porta?', 'puxadores, dobradiças e pivôs', 'A porta pivotante usa puxador e pivô próprios, escolhidos pela largura, altura e material da folha. A porta comum usa dobradiças e puxador alça; a de correr usa puxador concha.'),
    C + 'verniz-para-madeira.html': ('Quanto custa verniz para madeira?', 'vernizes, seladoras e acabamento', 'Lixe e limpe a madeira, passe a seladora e só depois aplique o verniz. Em porta e batente, passe também nos topos e nas bordas, por onde a umidade costuma entrar.'),
    C + 'vitro-maxim-ar.html': ('Quanto custa um vitrô maxim-ar?', 'vitrôs maxim-ar', 'No vitrô maxim-ar, a folha abre para fora e não ocupa espaço dentro do banheiro ou da cozinha. O alumínio não enferruja; o aço pede pintura em dia, e a madeira pede verniz ou pintura.'),
    'porta-de-aluminio/index.html': ('Quanto custa uma porta de alumínio?', 'portas de alumínio', 'A porta de alumínio não enferruja e se limpa com água e detergente neutro. Com vidro, clareia o ambiente; com postigo, ventila sem abrir; lambril fechada, dá mais privacidade.'),
    'basculantes/index.html': ('Quanto custa um vitrô basculante?', 'basculantes', 'O vitrô basculante ventila banheiro, lavabo e área de serviço sem ocupar espaço, porque o vidro gira dentro do próprio quadro. Se preferir que a folha inteira abra para fora, escolha o maxim-ar.'),
}
# só estes produtos (pelo começo do nome) entram na resposta do "Quanto custa"; sem regra, valem todos os da página
SO = {C + 'portas-de-aco-e-basculantes.html': r'Porta', C + 'batentes-e-alisares.html': r'Batente', C + 'puxadores-e-dobradicas.html': r'Puxador',
      C + 'verniz-para-madeira.html': r'Verniz', C + 'janelas-de-aluminio.html': r'Janela', C + 'portas-de-correr.html': r'Porta', C + 'portas-de-madeira.html': r'Porta',
      C + 'portas-pivotantes.html': r'Porta', C + 'portas-de-entrada.html': r'Porta', C + 'portas-para-banheiro.html': r'Porta', 'porta-de-aluminio/index.html': r'Porta',
      C + 'janelas-com-grade.html': r'Janela', C + 'janelas-de-aco.html': r'Janela', C + 'fechaduras.html': r'Fechadura', C + 'vitro-maxim-ar.html': r'Vitr'}
e = html.escape


def carregar():
    js = r"""const s=require('fs').readFileSync('assets/js/dados.js','utf8');
const P=require('vm').runInNewContext(s.slice(s.indexOf('const P ='),s.indexOf('\nconst AMB')).replace('const P =','P =')+';P');console.log(JSON.stringify(P))"""
    return json.loads(subprocess.run(['node', '-e', js], capture_output=True, text=True, check=True, cwd=RAIZ).stdout)


def brl(x):
    t = f'{x:,.2f}'.replace(',', 'X').replace('.', ',').replace('X', '.')
    return 'R$\u00a0' + (t[:-3] if t.endswith(',00') else t)


def medida(t):
    """'0,80x1,20', '080X120' e '1,00x200' viram '80x120 cm'; o resto fica como está."""
    m = re.fullmatch(r'\s*(\d+(?:,\d+)?)\s*[xX×]\s*(\d+(?:,\d+)?)\s*(?:cm|m)?\s*', t)
    if not m:
        return None
    cm = [round(float(n.replace(',', '.')) * (100 if ',' in n else 1)) for n in m.groups()]
    return tuple(cm) if min(cm) >= 20 else None


def medidas(p):
    if [v['n'] for v in p['v']] == ['Padrão']:
        return 'Ver no produto'
    nomes = list(dict.fromkeys((v.get('a') or {}).get('Tamanho') or v['n'] for v in p['v']))
    pares = [medida(n) for n in nomes]
    if all(pares):
        pares = sorted(set(pares), key=lambda c: (c[0] * c[1], c))
        nomes = [f'{a}x{b} cm' for a, b in pares]
    if len(nomes) > 4:
        return f'{nomes[0]} a {nomes[-1]} ({len(nomes)} medidas)' if all(pares) else ', '.join(nomes)
    return ', '.join(nomes)


def faixa(p):
    v = [x['p'] for x in p['v'] if x['p']]
    if not v:
        return 'Sob consulta'
    if all(x.get('e') == 0 for x in p['v']):
        return 'Esgotado'
    return brl(min(v)) if min(v) == max(v) else f'{brl(min(v))} a {brl(max(v))}'


def aplicar(P=None, hoje=None):
    P = {p['f']: p for p in (P or carregar())}
    d = hoje or datetime.date.today()
    mudou = []
    for arq, (perg, plural, resumo) in CATS.items():
        cam = os.path.join(RAIZ, arq)
        if not os.path.exists(cam):
            continue
        with open(cam, encoding='utf-8', newline='') as f:
            s = o = f.read()
        velho = re.search(re.escape(INI) + '.*?' + re.escape(FIM) + r'\n?', s, re.S)
        s = re.sub(re.escape(INI) + '.*?' + re.escape(FIM) + r'\n?', '', s, flags=re.S)
        s = re.sub(r'<details data-quanto>.*?</details>', '', s, flags=re.S)
        grade = s[s.index('<main'):s.index('Outras categorias')]
        itens = [P[c] for c in dict.fromkeys(re.findall(r'data-modal="(p\d+)"', grade)) if c in P]
        com = [(v['p'], p) for p in itens if re.match(SO.get(arq, ''), p['t']) for v in p['v'] if v['p'] and v.get('e') != 0]
        if not com:
            continue
        lo, hi = min(com, key=lambda x: x[0]), max(com, key=lambda x: x[0])
        resp = (f'Na Portas e Janelas Marilândia, em Belo Horizonte, {perg[len('Quanto custa '):-1]} custa de {brl(lo[0])} ({lo[1]["t"]}) a {brl(hi[0])} ({hi[1]["t"]}). '
                f'O valor muda com o modelo, o material e a medida. O frete é à parte, e a retirada na loja é gratuita.')

        def montar(data):
            linhas = ''.join(f'<tr><td><a href="../{e(p["u"])}">{e(p["t"])}</a></td><td>{e(medidas(p))}</td><td>{e(faixa(p))}</td></tr>' for p in itens)
            return (f'{INI}<section class="wrap pb-6 guia texto" aria-labelledby="resumo-cat"><h2 id="resumo-cat">Como escolher</h2><p>{e(resumo)}</p>'
                    f'<div class="gv-faq"><details><summary>Tabela de preços: {e(plural)}</summary><table><thead><tr><th style="width:41%">Modelo</th><th>Medidas</th><th style="width:28%">Preço</th></tr></thead><tbody>{linhas}</tbody></table></details></div>'
                    f'<p class="gv-autor">Preços da loja, sem frete, atualizados em {data}.</p></section>{FIM}\n')
        data = re.search(r'atualizados em (\d\d/\d\d/\d{4})', velho[0]) if velho else None
        novo = montar(data[1]) if data else None
        if not velho or novo != velho[0]:
            novo = montar(d.strftime('%d/%m/%Y'))
        iso = '-'.join(reversed(re.search(r'atualizados em (\S+)\.<', novo)[1].split('/')))
        alvo = '<section class="wrap pb-8 guia texto" aria-labelledby="faq-cat">'
        assert s.count(alvo) == 1 and s.count('<div class="gv-faq">') == 1, arq
        s = s.replace('<div class="gv-faq"><details', f'<div class="gv-faq"><details data-quanto><summary>{e(perg)}</summary><p>{e(resp)}</p></details><details', 1)
        s = s.replace(alvo, novo + alvo)

        def ld(m):
            try:
                g = json.loads(m[2])
            except ValueError:
                return m[0]
            if g.get('@type') == 'FAQPage':
                g['mainEntity'] = [{'@type': 'Question', 'name': perg, 'acceptedAnswer': {'@type': 'Answer', 'text': resp}}] + [q for q in g['mainEntity'] if q['name'] != perg]
            else:
                pag = [x for x in g.get('@graph', []) if x.get('@type') == 'CollectionPage']
                if not pag:
                    return m[0]
                pag[0]['dateModified'] = iso
            return m[1] + json.dumps(g, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + m[3]
        s = re.sub(r'(<script type="application/ld\+json">)(.*?)(</script>)', ld, s, flags=re.S)
        if s != o:
            with open(cam, 'w', encoding='utf-8', newline='') as f:
                f.write(s)
            mudou.append(arq)
            mapa = os.path.join(RAIZ, 'sitemap.xml')
            t = open(mapa, encoding='utf-8', newline='').read()
            t = re.sub(r'(<loc>' + re.escape(SITE + arq.replace('index.html', '')) + r'</loc>\s*<lastmod>)[^<]*', r'\g<1>' + d.isoformat(), t)
            open(mapa, 'w', encoding='utf-8', newline='').write(t)
    return mudou


if __name__ == '__main__':
    m = aplicar()
    print(len(m), 'página(s) atualizada(s):', ', '.join(m))
