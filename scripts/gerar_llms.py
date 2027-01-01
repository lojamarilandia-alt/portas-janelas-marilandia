#!/usr/bin/env python3
"""Monta as seções detalhadas do llms.txt a partir das páginas do próprio site.

O que faz:
  - Lê llms.txt, mantém as seções escritas à mão (loja, categorias, como comprar, catálogo resumido,
    perguntas frequentes, páginas úteis) e troca TODAS as seções geradas (marcadas abaixo) por versões novas.
  - Seções geradas (tudo vem das páginas publicadas, nada é inventado):
      1. Ficha completa dos produtos: medidas, preço por opção, ficha técnica e perguntas de cada produto
      2. Instalação: o que o site informa sobre instalar portas e janelas
      3. Entrega, frete e atendimento: políticas, frete por peso, cidades de MG e outros estados
      4. Cidades atendidas: uma entrada por página de cidade
      5. Blog: resumo de cada artigo
      6. Guias de escolha
  - É idempotente: pode rodar quantas vezes quiser.

Uso:  python3 scripts/gerar_llms.py            (grava llms.txt)
      python3 scripts/gerar_llms.py --stdout   (só mostra)
O publicar_catalogo.py chama esta rotina depois de mudar preços, para o llms.txt nunca ficar com preço velho.
"""
import glob, json, os, re, sys

from paginas import endereco
from bs4 import BeautifulSoup

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://portasejanelasmarilandia.com.br'
MARCADOR = '<!-- seções geradas por scripts/gerar_llms.py: não editar à mão -->'

# Títulos de blocos que se repetem em todas as páginas (rodapé, avaliações etc.) e não são conteúdo.
RUIDO = ('avaliações', 'compre pelo', 'loja física', 'redes sociais', 'seu carrinho', 'leia também',
         'produtos relacionados', 'produtos similares', 'produtos que você vai precisar', 'departamentos',
         'institucional', 'atendimento', 'inspirações', 'produtos em destaque', 'escolha seus produtos',
         'cotação rápida', 'qual vídeo', 'páginas regionais')


def ler(rel):
    with open(os.path.join(RAIZ, rel), encoding='utf-8') as f:
        return f.read()


def limpa(t):
    return re.sub(r'\s+', ' ', (t or '').replace('\u00a0', ' ')).strip()


def corta(t, n):
    t = limpa(t)
    if len(t) <= n:
        return t
    c = t[:n].rsplit(' ', 1)[0].rstrip(',;:')
    return c + '…'


def sopa(rel):
    return BeautifulSoup(ler(rel), 'html.parser')


def meta_desc(s):
    m = s.find('meta', attrs={'name': 'description'})
    return limpa(m['content']) if m and m.get('content') else ''


def h1(s):
    h = s.find('h1')
    return limpa(h.get_text(' ')) if h else ''


def faq_jsonld(s):
    """Perguntas e respostas dos dados estruturados da página (FAQPage), sem repetição."""
    saida, vistos = [], set()

    def anda(x):
        if isinstance(x, dict):
            if x.get('@type') == 'Question':
                q = limpa(x.get('name'))
                a = x.get('acceptedAnswer') or {}
                r = limpa(BeautifulSoup(a.get('text', ''), 'html.parser').get_text(' ')) if isinstance(a, dict) else ''
                if q and r and q not in vistos:
                    vistos.add(q); saida.append((q, r))
            for v in x.values():
                anda(v)
        elif isinstance(x, list):
            for v in x:
                anda(v)
    for tag in s.find_all('script', type='application/ld+json'):
        try:
            anda(json.loads(tag.string or ''))
        except ValueError:
            pass
    return saida


def tabela_linhas(tb):
    linhas = []
    for tr in tb.find_all('tr'):
        cels = [limpa(c.get_text(' ')) for c in tr.find_all(['th', 'td'])]
        cels = [c for c in cels if c]
        if cels:
            linhas.append(cels)
    return linhas


def secoes(s, max_par=2, max_chars=380):
    """Divide o <main> da página em blocos por <h2>: [(titulo, [linhas de texto])]."""
    raiz = s.find('main') or s
    out, atual = [], None
    for el in raiz.find_all(['h2', 'p', 'li', 'table', 'details']):
        if el.name == 'h2':
            atual = (limpa(el.get_text(' ')), [])
            out.append(atual)
            continue
        if atual is None:
            continue
        # evita contar duas vezes o que está dentro de tabela/details
        if el.name in ('p', 'li') and el.find_parent(['table', 'details']):
            continue
        if el.name == 'table':
            for c in tabela_linhas(el):
                atual[1].append(' | '.join(c))
        elif el.name == 'details':
            q = el.find(['summary'])
            p = el.find('p')
            if q and p:
                atual[1].append('P: ' + limpa(q.get_text(' ')) + ' R: ' + limpa(p.get_text(' ')))
        else:
            t = limpa(el.get_text(' '))
            if len(t) > 25:
                atual[1].append(t)
    limpo = []
    for tit, linhas in out:
        if any(tit.lower().startswith(r) for r in RUIDO):
            continue
        if tit.lower().startswith('perguntas frequentes'):
            continue          # as perguntas entram à parte, pelos dados estruturados
        # tira linhas duplicadas e limita o tamanho
        vistas, ls = set(), []
        for l in linhas:
            if l in vistas:
                continue
            vistas.add(l)
            ls.append(l)
        if ls:
            limpo.append((tit, ls))
    return limpo


def escreve_secoes(sec, max_par=2, max_chars=380, tabela_inteira=False, max_tab=99):
    out = []
    for tit, linhas in sec:
        out.append(f'- **{tit}**')
        n = 0
        t = 0
        for l in linhas:
            eh_tab = ' | ' in l and len(l) < 200
            if eh_tab:
                t += 1
                if t > max_tab:
                    continue
            if not eh_tab and not l.startswith('P: ') and n >= max_par:
                continue
            if not eh_tab and not l.startswith('P: '):
                n += 1
            out.append('  - ' + corta(l, 600 if (eh_tab or tabela_inteira) else max_chars))
    return out



def paginas_reais(padrao):
    """Páginas que existem de verdade (as que só redirecionam ficam de fora)."""
    return sorted(a for a in glob.glob(padrao) if 'http-equiv="refresh"' not in open(a, encoding='utf-8').read(3000))

# ---------------------------------------------------------------------- produtos
def carregar_produtos():
    txt = ler('assets/js/dados.js')
    m = re.search(r'const P = (\[.*?\]);\s*\n', txt, re.S)
    return json.loads(m.group(1))


def brl(v):
    return 'R$ ' + f'{v:,.2f}'.replace(',', 'X').replace('.', ',').replace('X', '.')


def urls_do_catalogo(base):
    """Título -> endereço oficial de cada produto, como já está no catálogo resumido do llms.txt."""
    m = re.findall(r'(?m)^- \[(.+?)\]\((' + re.escape(SITE) + r'/produtos/[^)\s]+)\)', base)
    return {t: u for t, u in m}


def arquivo_da_url(url):
    rel = url.replace(SITE + '/', '')
    return rel + 'index.html' if rel.endswith('/') else rel


def secao_produtos(max_faq=0, base=''):
    P = carregar_produtos()
    oficiais = urls_do_catalogo(base)
    out = ['## Ficha completa dos produtos (medidas, preço por opção e ficha técnica)', '',
           'Cada produto abaixo traz a página oficial, as medidas disponíveis com o preço de cada uma (em reais), '
           'a ficha técnica e as dúvidas mais comuns. Os preços acompanham o catálogo do site.', '']
    por_cat = {}
    for p in P:
        por_cat.setdefault(p['c'], []).append(p)
    for cat in sorted(por_cat):
        out += [f'### {cat} ({len(por_cat[cat])} produtos)', '']
        for p in por_cat[cat]:
            url = oficiais.get(p['t'])
            if not url:
                url = f'{SITE}/{endereco(p)}'   # página de verdade, nunca a página-atalho
            rel_dir = arquivo_da_url(url)
            out.append(f'#### {p["t"]}')
            out.append(f'- Página: {url}')
            ficha, faq, tabela = [], [], []
            pagina_ok = os.path.exists(os.path.join(RAIZ, rel_dir)) and rel_dir.endswith('/index.html') and any(v['s'] in ler(rel_dir) for v in p.get('v', []))
            if pagina_ok:
                s = sopa(rel_dir)
                for tb in s.find_all('table', class_='pp-spec'):
                    ls = tabela_linhas(tb)
                    if ls and all(len(l) == 2 and 'R$' in l[1] for l in ls):
                        tabela = ls
                    elif ls and any(l[0].lower().startswith(('material', 'peso', 'o que acompanha')) for l in ls):
                        ficha = ls
                faq = faq_jsonld(s)
            usados = ('material', 'ambiente indicado', 'o que acompanha', 'peso aproximado')
            tem_material = any(l[0].lower() == 'material' for l in ficha)
            if p.get('m') and not tem_material:
                out.append(f'- Material: {", ".join(p["m"])}')
            for l in ficha:
                if len(l) >= 2 and l[0].lower() in usados:
                    out.append(f'- {l[0]}: {l[1]}')
            if tabela:
                precos = '; '.join(f'{l[0]} {l[1]}' for l in tabela)
            else:
                precos = '; '.join(f'{v["n"]} {brl(v["p"])}' for v in p.get('v', []))
            if precos:
                out.append(f'- Preço por medida/opção: {precos}')
            if faq and max_faq:
                out.append('- Dúvidas frequentes:')
                for q, r in faq[:max_faq]:
                    out.append(f'  - {q} {corta(r, 280)}')
            out.append('')
    return out


# ---------------------------------------------------------------------- instalação
def secao_instalacao():
    """Reúne o que o site já diz sobre instalação: fichas técnicas, FAQs e artigos."""
    out = ['## Instalação de portas e janelas (o que o site informa)', '']
    out.append('- A loja tem funcionário próprio que instala portas e janelas; o cliente também pode contratar outro profissional de sua escolha. O prazo de instalação varia e pode chegar a 7 dias; a equipe confirma pelo WhatsApp antes de agendar.')
    out.append('- Antes de instalar, a equipe confere a medida do vão pelo WhatsApp para evitar erro na obra.')
    out.append('')
    perguntas, vistos = [], set()
    arquivos = (glob.glob(os.path.join(RAIZ, '**', 'index.html'), recursive=True) +
                glob.glob(os.path.join(RAIZ, '*.html')) + glob.glob(os.path.join(RAIZ, 'guias', '*.html')))
    for arq in sorted(arquivos):
        rel = os.path.relpath(arq, RAIZ)
        if rel.startswith(('admin', 'painel', 'us/', 'es/', 'produtos/', '.git', 'cdn-cgi', 'janela-color', 'portas-color', 'janelas1')):
            continue
        s = sopa(rel)
        for q, r in faq_jsonld(s):
            if re.search(r'instala|instalar|assentar|colocar|fixar|batente|vão', q, re.I) and q not in vistos:
                vistos.add(q)
                perguntas.append((q, r, rel))
    out.append('### Perguntas e respostas sobre instalação')
    out.append('')
    for q, r, rel in perguntas:
        out.append(f'- **{q}** {corta(r, 420)}')
    out.append('')
    out.append('### Artigos e guias do site que ajudam na instalação')
    out.append('')
    for rel, tit in [('blog/como-medir-o-vao-antes-de-comprar/index.html', 'Como medir o vão antes de comprar'),
                     ('blog/medidas-de-porta-marco-batente-e-guarnicao-guia-pratico/index.html', 'Medidas de porta, marco (batente) e guarnição'),
                     ('blog/porta-com-batente-de-aluminio-caixonete-medidas-e-precos/index.html', 'Porta com batente de alumínio (caixonete)'),
                     ('blog/kit-porta-pronta-pvc-ou-madeira-economia-obra/index.html', 'Kit porta pronta: como economizar na instalação'),
                     ('blog/o-que-vem-na-compra-de-uma-porta/index.html', 'O que vem na compra de uma porta'),
                     ('guias/como-escolher-lado-abertura-porta.html', 'Como escolher o lado de abertura da porta')]:
        if os.path.exists(os.path.join(RAIZ, rel)):
            url = SITE + '/' + rel.replace('index.html', '')
            out.append(f'- [{tit}]({url}): {meta_desc(sopa(rel))}')
    out.append('')
    return out


# ---------------------------------------------------------------------- entrega, frete, atendimento
def secao_entrega():
    out = ['## Entrega, frete, prazos e atendimento (Minas Gerais e Brasil)', '']
    paginas = [('politica-de-retirada-entrega-e-trocas/index.html', 'Política de retirada, entrega e trocas', '/politica-de-retirada-entrega-e-trocas/'),
               ('envio-para-todo-brasil.html', 'Envio para todo o Brasil', '/envio-para-todo-brasil.html'),
               ('cidades-atendidas-mg.html', 'Cidades atendidas em Minas Gerais', '/cidades-atendidas-mg.html'),
               ('politica-de-troca-e-devolucao/index.html', 'Política de troca e devolução', '/politica-de-troca-e-devolucao/'),
               ('orcamento-obra-construtoras/index.html', 'Orçamento para obras e construtoras', '/orcamento-obra-construtoras/'),
               ('contato/index.html', 'Contato', '/contato/')]
    for rel, nome, caminho in paginas:
        if not os.path.exists(os.path.join(RAIZ, rel)):
            continue
        s = sopa(rel)
        out += [f'### {nome}', '', f'- Página: {SITE}{caminho}']
        d = meta_desc(s)
        if d:
            out.append(f'- Resumo: {d}')
        out += escreve_secoes(secoes(s), max_par=3, max_chars=420, tabela_inteira=True)
        faq = faq_jsonld(s)
        if faq:
            out.append('- **Perguntas frequentes**')
            for q, r in faq:
                out.append(f'  - {q} {corta(r, 360)}')
        out.append('')
    return out


# ---------------------------------------------------------------------- cidades
def secao_cidades():
    out = ['## Cidades com página própria (entrega e orçamento por região)', '',
           'A loja entrega com frota própria na Grande BH e em Minas Gerais e envia por transportadora para outros estados. '
           'Cada cidade abaixo tem uma página com produtos e canal de orçamento pelo WhatsApp.', '']
    pastas = paginas_reais(os.path.join(RAIZ, 'portas-e-janelas-*', 'index.html'))
    for arq in pastas:
        rel = os.path.relpath(arq, RAIZ)
        slug = rel.split('/')[0]
        s = sopa(rel)
        out.append(f'### {h1(s) or slug}')
        out.append(f'- Página: {SITE}/{slug}/')
        d = meta_desc(s)
        if d:
            out.append(f'- Resumo: {d}')
        for q, r in faq_jsonld(s)[:3]:
            out.append(f'- {q} {corta(r, 380)}')
        out.append('')
    return out


# ---------------------------------------------------------------------- blog e guias
def secao_blog():
    out = ['## Blog: resumo de cada artigo', '',
           'Artigos de escolha, medidas e instalação escritos pela equipe da loja.', '']
    for arq in paginas_reais(os.path.join(RAIZ, 'blog', '*', 'index.html')):
        rel = os.path.relpath(arq, RAIZ)
        slug = rel.split('/')[1]
        s = sopa(rel)
        out.append(f'### {h1(s) or slug}')
        out.append(f'- Página: {SITE}/blog/{slug}/')
        d = meta_desc(s)
        if d:
            out.append(f'- Resumo: {d}')
        out += escreve_secoes(secoes(s)[:4], max_par=1, max_chars=280, max_tab=4)
        faq = faq_jsonld(s)
        if faq:
            out.append('- **Perguntas frequentes**')
            for q, r in faq[:3]:
                out.append(f'  - {q} {corta(r, 300)}')
        out.append('')
    return out


def secao_guias():
    out = ['## Guias de escolha: resumo de cada guia', '']
    for arq in paginas_reais(os.path.join(RAIZ, 'guias', '*.html')):
        rel = os.path.relpath(arq, RAIZ)
        s = sopa(rel)
        out.append(f'### {h1(s) or rel}')
        out.append(f'- Página: {SITE}/{rel}')
        d = meta_desc(s)
        if d:
            out.append(f'- Resumo: {d}')
        out += escreve_secoes(secoes(s), max_par=3, max_chars=420, tabela_inteira=True)
        faq = faq_jsonld(s)
        if faq:
            out.append('- **Perguntas frequentes**')
            for q, r in faq:
                out.append(f'  - {q} {corta(r, 320)}')
        out.append('')
    return out


# ---------------------------------------------------------------------- montagem
GERADAS = ('## Instalação (resumo)', '## Cidades atendidas com página própria', '## Blog e guias (resumo de uma linha)', '## Ficha completa dos produtos', '## Instalação de portas e janelas', '## Entrega, frete, prazos e atendimento',
           '## Cidades com página própria', '## Blog: resumo de cada artigo', '## Guias de escolha: resumo de cada guia')


def secao_resumo():
    """Versão curta, que vai no llms.txt: IAs que leem só o começo do arquivo já pegam o essencial."""
    out = ['## Instalação (resumo)', '',
           '- Montador próprio da loja, para todo o estado de Minas Gerais, com mais segurança e garantia do serviço; o cliente também pode contratar outro profissional.',
           '- Entrega em Minas Gerais com veículo próprio da loja; para outros estados, só por transportadora (instalação por conta do cliente).',
           '- Prazo de instalação varia e pode chegar a 7 dias. Orçamento da instalação pelo WhatsApp (31) 97259-2933.',
           f'- Detalhes: {SITE}/instalacao/', '']
    out += ['## Cidades atendidas com página própria', '']
    for arq in paginas_reais(os.path.join(RAIZ, 'portas-e-janelas-*', 'index.html')):
        rel = os.path.relpath(arq, RAIZ); slug = rel.split('/')[0]
        s = sopa(rel)
        out.append(f'- [{h1(s) or slug}]({SITE}/{slug}/): {corta(meta_desc(s), 150)}')
    out += ['', '## Blog e guias (resumo de uma linha)', '']
    for arq in paginas_reais(os.path.join(RAIZ, 'blog', '*', 'index.html')) + paginas_reais(os.path.join(RAIZ, 'guias', '*.html')) + [os.path.join(RAIZ, 'instalacao', 'index.html')]:
        if not os.path.exists(arq):
            continue
        rel = os.path.relpath(arq, RAIZ); s = sopa(rel)
        url = SITE + '/' + rel.replace('index.html', '')
        out.append(f'- [{h1(s)}]({url}): {corta(meta_desc(s), 170)}')
    out.append('')
    return out


def _separa(texto_atual):
    partes = re.split(r'(?m)^(?=## )', texto_atual)
    return [p.replace(MARCADOR + '\n\n', '').replace(MARCADOR + '\n', '') for p in partes if not p.startswith(GERADAS)]


def _insere(mantidas, blocos):
    bloco = MARCADOR + '\n\n' + '\n'.join('\n'.join(b).rstrip() + '\n' for b in blocos)
    out, ok = [], False
    for p in mantidas:
        if p.startswith('## Páginas úteis') and not ok:
            out.append(bloco + '\n'); ok = True
        out.append(p)
    if not ok:
        out.append('\n' + bloco)
    return re.sub(r'\n{3,}', '\n\n', ''.join(out)).rstrip('\n') + '\n'


def montar(texto_atual, max_faq=0, completo=False):
    mantidas = _separa(texto_atual)
    if not completo:
        return _insere(mantidas, [secao_resumo()])
    base = '\n'.join(mantidas)
    return _insere(mantidas, [secao_produtos(max_faq, base), secao_instalacao(), secao_entrega(), secao_cidades(), secao_blog(), secao_guias()])


def main():
    if '--stdout' not in sys.argv:  # o catálogo acompanha os preços novos em toda publicação
        import gerar_catalogo
        gerar_catalogo.main()
    atual = ler('llms.txt')
    curto = montar(atual)
    cheio = montar(atual, completo=True)
    cheio = cheio.replace('# Portas e Janelas Marilândia', '# Portas e Janelas Marilândia (versão completa)', 1)
    if '--stdout' in sys.argv:
        sys.stdout.write(curto)
        return 0
    for nome, txt in (('llms.txt', curto), ('llms-full.txt', cheio)):
        with open(os.path.join(RAIZ, nome), 'w', encoding='utf-8', newline='') as f:
            f.write(txt)
        linhas = [l for l in txt.splitlines() if l.strip()]
        print(f'{nome}: {len(txt.splitlines())} linhas ({len(linhas)} com conteúdo), {len(txt.encode())/1024:.1f} KB')
    return 0


if __name__ == '__main__':
    sys.exit(main())
