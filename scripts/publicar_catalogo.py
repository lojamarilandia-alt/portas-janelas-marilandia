#!/usr/bin/env python3
"""Publica no site o que foi aprovado no painel /admin (Fase 4A: PREÇOS E PROMOÇÕES).

O que faz, nesta ordem:
  1. Busca no Supabase a última publicação pendente (a "foto" do catálogo gravada ao clicar em Publicar).
  2. Compara com o catálogo que está no site (assets/js/dados.js).
  3. Propaga as mudanças de preço e de promoção (preço "de/por") em TODOS os lugares onde o preço está escrito:
     dados.js, feed-google.xml, página do produto (dados estruturados do Google, preço da tela, tabela, WhatsApp),
     cartões de "produtos similares", categorias, home, guias, blog e llms.txt.
  4. Confere o resultado. Se algo essencial não bater, NÃO grava nada e marca a publicação com erro.
  5. Mudanças que esta fase ainda não publica (texto, foto, estoque, produto novo ou removido, loja e banners)
     NÃO são aplicadas: ficam listadas no relatório da publicação, para o site nunca ficar pela metade.

Uso:
  python3 scripts/publicar_catalogo.py                       (usa SUPABASE_URL, SUPABASE_KEY, CHAVE_PUBLICACAO)
  python3 scripts/publicar_catalogo.py --snapshot arq.json   (teste local, sem banco)  [--dry-run]
"""
import argparse, glob, json, os, re, sys, urllib.request

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NBSP = '\u00a0'


# ---------- formatos ----------
def brl(x):
    return 'R$ ' + f'{x:,.2f}'.replace(',', 'X').replace('.', ',').replace('X', '.')

def dec(x):
    return f'{x:.2f}'

def apartir(x):
    return f'{x:,.0f}'.replace(',', '.') if float(x).is_integer() else f'{x:,.2f}'.replace(',', 'X').replace('.', ',').replace('X', '.')

def enc_zap(x):
    return 'R%24%C2%A0' + f'{x:,.2f}'.replace(',', 'X').replace('.', '%2C').replace('X', '.')

def num(s):
    return float(s.replace('.', '').replace(',', '.'))

def ler(caminho):
    with open(os.path.join(RAIZ, caminho), encoding='utf-8', newline='') as f:
        return f.read()

def gravar(caminho, texto):
    with open(os.path.join(RAIZ, caminho), 'w', encoding='utf-8', newline='') as f:
        f.write(texto)


# ---------- Supabase ----------
def rpc(nome, corpo):
    req = urllib.request.Request(os.environ['SUPABASE_URL'].rstrip('/') + '/rest/v1/rpc/' + nome, data=json.dumps(corpo).encode(),
                                 headers={'apikey': os.environ['SUPABASE_KEY'], 'Authorization': 'Bearer ' + os.environ['SUPABASE_KEY'], 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=60) as r:
        t = r.read().decode()
        return json.loads(t) if t else None


# ---------- catálogo atual do site ----------
def carregar_dados():
    texto = ler('assets/js/dados.js')
    m = re.search(r'const P = (\[.*?\]);\n', texto, re.S)
    return texto, json.loads(m.group(1))

def slug_do_href(href):
    h = href.split('#')[0].split('?')[0].rstrip('/')
    h = re.sub(r'/index\.html$', '', h)
    h = re.sub(r'\.html$', '', h)
    return h.rsplit('/', 1)[-1]


def redireciona(antigo, atual):
    """O endereço antigo já é uma página-atalho para o atual (páginas repetidas que foram juntadas)?"""
    rel = f'produtos/{antigo}/index.html'
    return os.path.exists(os.path.join(RAIZ, rel)) and f'url=https://portasejanelasmarilandia.com.br/produtos/{atual}/"' in ler(rel)


# ---------- comparação ----------
def comparar(P, snap):
    """Devolve (mudancas_de_preco_por_produto, lista_de_avisos_do_que_nao_e_publicado)."""
    antigos = {p['f']: p for p in P}
    novos = {p['codigo']: p for p in snap['produtos']}
    precos, avisos = {}, []
    for cod in novos:
        if cod not in antigos:
            avisos.append(f'Produto novo "{novos[cod]["titulo"]}" ({cod}): ainda não vai ao site.')
    for cod, p in antigos.items():
        n = novos.get(cod)
        if n is None:
            continue  # inativo no painel: tirado do ar por publicar_inativos.py
        o_sku = {v['s']: v for v in p['v']}
        n_sku = {v['sku']: v for v in n['variacoes']}
        mud = {}
        for sku, v in n_sku.items():
            if sku not in o_sku:
                avisos.append(f'"{p["t"]}": variação nova {sku}: ainda não vai ao site.')
                continue
            ov = o_sku[sku]
            np_, no_ = float(v['preco']), float(v['preco_de'] or 0)
            if abs(np_ - ov['p']) > 0.001 or abs(no_ - float(ov['o'] or 0)) > 0.001:
                mud[sku] = (ov['p'], ov['o'], np_, no_)
            if v['nome'] != ov['n']:
                avisos.append(f'"{p["t"]}": nome da variação {sku} mudou: ainda não vai ao site.')
        for sku in o_sku:
            if sku not in n_sku:
                avisos.append(f'"{p["t"]}": variação {sku} foi removida: continua no site.')
        if mud:
            precos[cod] = mud
        outros = []
        if n['titulo'] != p['t']: outros.append('nome')
        if n['categoria'] != p['c']: outros.append('categoria')
        if (n['marca'] or '') != (p['b'] or ''): outros.append('marca')
        if (n['resumo'] or '') != (p['r'] or ''): outros.append('resumo')
        if list(n['materiais'] or []) != list(p['m'] or []): outros.append('materiais')
        d = n['descricao'] or {}
        if any(d.get(k) != p['d'].get(k) for k in ('intro', 'itens', 'faq', 'inclui', 'blocos')): outros.append('descrição/FAQ')
        if [f['caminho'] for f in n['fotos']] != list(p['i']): outros.append('fotos')
        nf = len(n['fotos'])
        if [f['legenda'] or '' for f in n['fotos']] != ((list(p['l'] or []) + [''] * nf)[:nf]) and nf == len(p['i']): outros.append('legendas')
        if n['slug'] != p['h'] and not redireciona(n['slug'], p['h']): outros.append('endereço da página')
        if outros:
            avisos.append(f'"{p["t"]}": {", ".join(outros)} alterado(s): ainda não vai ao site.')
    return precos, avisos


# ---------- aplicação ----------
def patch_dados(texto, precos):
    for cod, mud in precos.items():
        for sku, (_, _, np_, no_) in mud.items():
            padrao = re.compile(r'("s":"' + re.escape(sku) + r'","a":\{[^}]*\},"n":"[^"]*","p":)([0-9.]+)(,"o":)([0-9.]+)')
            def sub(m):
                f = lambda x: str(int(x)) if float(x).is_integer() else repr(round(x, 2))
                return m.group(1) + f(np_) + m.group(3) + f(no_)
            texto, n = padrao.subn(sub, texto)
            if n != 1:
                raise RuntimeError(f'dados.js: não achei a variação {sku} (achei {n}).')
    return texto

def patch_feed(texto, precos):
    for cod, mud in precos.items():
        for sku, (_, _, np_, _) in mud.items():
            padrao = re.compile(r'(<g:id>' + re.escape(sku) + r'</g:id>.*?<g:price>)[0-9.]+( BRL</g:price>)', re.S)
            texto, n = padrao.subn(lambda m: m.group(1) + dec(np_) + m.group(2), texto, count=1)
            if n != 1:
                yield_aviso(f'feed-google.xml: variação {sku} não está no feed (preço não atualizado lá).')
    return texto

AVISOS_EXTRA = []
def yield_aviso(t):
    AVISOS_EXTRA.append(t)

def minimo(vars_):  # vars_: lista de (sku, p, o)
    return min(vars_, key=lambda x: (x[1], 0))

def patch_pagina_produto(texto, p_antigo, novos_precos):
    """Atualiza a página do próprio produto. novos_precos: {sku: (p, o)} de todas as variações."""
    antigos = {v['s']: (v['p'], v['o']) for v in p_antigo['v']}
    ordem = [v['s'] for v in p_antigo['v']]
    old_min = min(antigos[s][0] for s in ordem); new_min = min(novos_precos[s][0] for s in ordem)
    old_max = max(antigos[s][0] for s in ordem); new_max = max(novos_precos[s][0] for s in ordem)
    sku_min_old = min(ordem, key=lambda s: antigos[s][0]); sku_min_new = min(ordem, key=lambda s: novos_precos[s][0])
    # dados estruturados por variação
    for sku in ordem:
        ant, nov = antigos[sku][0], novos_precos[sku][0]
        if ant != nov:
            texto = re.sub(r'("sku":"' + re.escape(sku) + r'","priceCurrency":"BRL","price":")[0-9.]+(")', lambda m: m.group(1) + dec(nov) + m.group(2), texto)
    texto = re.sub(r'("lowPrice":")[0-9.]+(","highPrice":")[0-9.]+(")', lambda m: m.group(1) + dec(new_min) + m.group(2) + dec(new_max) + m.group(3), texto)
    texto = re.sub(r'(product:price:amount" content=")[0-9.]+(")', lambda m: m.group(1) + dec(new_min) + m.group(2), texto)
    texto = re.sub(r'(a partir de R\$ )[0-9.,]+(")', lambda m: m.group(1) + apartir(new_min) + m.group(2), texto)
    # preço mostrado na tela (variação mais barata) e "de/por"
    if old_min != new_min or antigos[sku_min_old][1] != novos_precos[sku_min_new][1]:
        texto = re.sub(r'(id="ppPreco">)R\$ [0-9.,]+(<)', lambda m: m.group(1) + brl(new_min) + m.group(2), texto)
        o_new = novos_precos[sku_min_new][1]
        texto = re.sub(r'(id="ppAntes">)[^<]*(<)', lambda m: m.group(1) + (brl(o_new) if o_new else '') + m.group(2), texto)
        if o_new and o_new > new_min:
            pct = round((1 - new_min / o_new) * 100)
            texto = re.sub(r'(<span class="[^"]*" id="ppOff")( hidden)?(>)[^<]*(<)', lambda m: m.group(1) + m.group(3) + f'{pct}% OFF' + m.group(4), texto)
        else:
            texto = re.sub(r'(<span class="[^"]*" id="ppOff")( hidden)?(>)[^<]*(<)', lambda m: m.group(1) + ' hidden' + m.group(3) + m.group(4), texto)
        # mensagem pronta do WhatsApp (variação padrão)
        texto = texto.replace(enc_zap(old_min), enc_zap(new_min))
    # tabela de preços por variação
    for v in p_antigo['v']:
        ant, nov = antigos[v['s']][0], novos_precos[v['s']][0]
        if ant != nov:
            rot = re.escape(v['n'].replace(' · ', ' - '))
            texto = re.sub(r'(<th scope="row" class="py-2 pr-3">' + rot + r'</th><td class="py-2 font-bold">)R\$ [0-9.,]+(</td>)', lambda m: m.group(1) + brl(nov) + m.group(2), texto)
    return texto

def ancoras(texto, slugs):
    """Lista (inicio, fim, slug): do href até o </a> correspondente."""
    res = []
    for m in re.finditer(r'<a [^>]*href="([^"]*)"[^>]*>', texto):
        s = slug_do_href(m.group(1))
        if s in slugs:
            fim = texto.find('</a>', m.end())
            res.append((m.start(), (fim + 4) if fim >= 0 else m.end(), s))
    return res

def mais_proximo(ancs, pos, maximo=450):
    melhor = None
    for ini, fim, s in ancs:
        d = 0 if ini <= pos <= fim else (ini - pos if pos < ini else pos - fim)
        if d <= maximo and (melhor is None or d < melhor[0]):
            melhor = (d, s)
    return melhor

def patch_cartoes(texto, trocas, slugs):
    """Troca o preço mínimo antigo pelo novo onde o link mais próximo é do produto alterado.
    trocas: {slug: (old_min, new_min)}"""
    links = ancoras(texto, slugs)
    if not links:
        return texto, 0
    saida, ultimo, feitos = [], 0, 0
    for m in re.finditer(r'R\$[ \u00a0]?([0-9]{1,3}(?:\.[0-9]{3})*,[0-9]{2})', texto):
        valor = num(m.group(1))
        achado = mais_proximo(links, m.start())
        if not achado:
            continue
        dist, s = achado
        if s in trocas and abs(trocas[s][0] - valor) < 0.001:
            saida.append(texto[ultimo:m.start(1)]); saida.append(f'{trocas[s][1]:,.2f}'.replace(',', 'X').replace('.', ',').replace('X', '.')); ultimo = m.end(1); feitos += 1
    saida.append(texto[ultimo:])
    return ''.join(saida), feitos

def patch_llms(texto, trocas):
    for s, (om, nm) in trocas.items():
        texto = re.sub(r'(/produtos/' + re.escape(s) + r'/\)[^\n]*?a partir de R\$ )[0-9.,]+( \()', lambda m: m.group(1) + apartir(nm) + m.group(2), texto)
    return texto

def patch_stub(texto, nm):
    return re.sub(r'(a partir de R\$ )[0-9.,]+', lambda m: m.group(1) + apartir(nm), texto)


# ---------- verificação ----------
def verificar(P_novo, precos, trocas):
    erros, avisos = [], []
    dados_t, P2 = carregar_dados()
    mapa = {v['s']: v for p in P2 for v in p['v']}
    for cod, mud in precos.items():
        for sku, (_, _, np_, no_) in mud.items():
            v = mapa.get(sku)
            if not v or abs(v['p'] - np_) > 0.001 or abs(float(v['o'] or 0) - no_) > 0.001:
                erros.append(f'dados.js não ficou com o preço novo de {sku}.')
    feed = ler('feed-google.xml')
    for cod, mud in precos.items():
        for sku, (_, _, np_, _) in mud.items():
            m = re.search(r'<g:id>' + re.escape(sku) + r'</g:id>.*?<g:price>([0-9.]+) BRL', feed, re.S)
            if m and abs(float(m.group(1)) - np_) > 0.001:
                erros.append(f'feed-google.xml não ficou com o preço novo de {sku}.')
    # sobras: preço antigo ainda ao lado de link do produto
    slugs = {p['h'] for p in P2}
    for arq in glob.glob(os.path.join(RAIZ, '**', '*.html'), recursive=True):
        rel = os.path.relpath(arq, RAIZ)
        if rel.startswith(('.git', 'us/', 'node_modules')):
            continue
        t = ler(rel)
        links = ancoras(t, slugs)
        if not any(x[2] in trocas for x in links):
            continue
        for m in re.finditer(r'R\$[ \u00a0]?([0-9]{1,3}(?:\.[0-9]{3})*,[0-9]{2})', t):
            achado = mais_proximo(links, m.start())
            if achado:
                s = achado[1]
                if s in trocas and abs(num(m.group(1)) - trocas[s][0]) < 0.001 and trocas[s][0] != trocas[s][1]:
                    msg = f'{rel}: ainda mostra o preço antigo R$ {m.group(1)} perto do link de "{s}".'
                    if msg not in avisos: avisos.append(msg)
    return erros, avisos


# ---------- principal ----------
def P_atual():
    return carregar_dados()[1]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--snapshot'); ap.add_argument('--dry-run', action='store_true'); ap.add_argument('--saida')
    ap.add_argument('--finalizar', help='marca a publicação como no_ar ou erro, usando o arquivo de --saida')
    ap.add_argument('--commit', default='')
    a = ap.parse_args()
    if a.finalizar:
        r = json.load(open(a.saida, encoding='utf-8'))
        rpc('marcar_publicacao', {'chave': os.environ['CHAVE_PUBLICACAO'], 'pub_id': r['pub_id'], 'novo_status': a.finalizar,
                                  'novo_detalhe': (r['texto'] + (f'\nVersão do site: {a.commit}. Aparece no ar em 1 a 3 minutos.' if a.finalizar == 'no_ar' and a.commit else ''))[:4000]})
        return 0
    pub_id = None
    if a.snapshot:
        snap = json.load(open(a.snapshot, encoding='utf-8'))
        if 'snapshot' in snap: pub_id, snap = snap.get('id'), snap['snapshot']
    else:
        r = rpc('ler_publicacao_pendente', {'chave': os.environ['CHAVE_PUBLICACAO']})
        if not r:
            print('Nenhuma publicação pendente.'); return 0
        pub_id, snap = r['id'], r['snapshot']
    def marcar(status, detalhe):
        if a.snapshot or a.dry_run or pub_id is None: return
        rpc('marcar_publicacao', {'chave': os.environ['CHAVE_PUBLICACAO'], 'pub_id': pub_id, 'novo_status': status, 'novo_detalhe': detalhe[:4000]})
    try:
        dados_txt, P = carregar_dados()
        precos, avisos = comparar(P, snap)
        resumo = []
        alterados = []
        if precos:
            trocas = {}
            por_cod = {p['f']: p for p in P}
            novos_por_cod = {p['codigo']: p for p in snap['produtos']}
            # arquivos: dados.js e feed
            dados_novo = patch_dados(dados_txt, precos)
            feed_novo = patch_feed(ler('feed-google.xml'), precos)
            for cod, mud in precos.items():
                p = por_cod[cod]
                novos = {v['sku']: (float(v['preco']), float(v['preco_de'] or 0)) for v in novos_por_cod[cod]['variacoes']}
                for v in p['v']:
                    novos.setdefault(v['s'], (v['p'], v['o']))
                om = min(v['p'] for v in p['v']); nm = min(novos[v['s']][0] for v in p['v'])
                trocas[p['h']] = (om, nm)
            slugs = {p['h'] for p in P}
            tocados = {}
            for arq in sorted(glob.glob(os.path.join(RAIZ, '**', '*'), recursive=True)):
                rel = os.path.relpath(arq, RAIZ)
                if not os.path.isfile(arq) or rel.startswith(('.git/', 'node_modules/', 'assets/', 'us/', 'painel/', 'admin/')) or not rel.endswith(('.html', '.txt')):
                    continue
                t = ler(rel); novo = t
                if rel == 'llms.txt':
                    novo = patch_llms(novo, {s: v for s, v in trocas.items() if v[0] != v[1]})
                else:
                    for cod, mud in precos.items():
                        p = por_cod[cod]
                        if rel in (f'produtos/{p["h"]}/index.html', f'produtos/{p["h"]}.html'):
                            novos = {v['sku']: (float(v['preco']), float(v['preco_de'] or 0)) for v in novos_por_cod[cod]['variacoes']}
                            for v in p['v']: novos.setdefault(v['s'], (v['p'], v['o']))
                            if rel.endswith('/index.html'):
                                novo = patch_pagina_produto(novo, p, novos)
                            elif trocas[p['h']][0] != trocas[p['h']][1]:
                                novo = patch_stub(novo, trocas[p['h']][1])
                    mudou = {s: v for s, v in trocas.items() if v[0] != v[1]}
                    if mudou:
                        novo, _ = patch_cartoes(novo, mudou, slugs)
                if novo != t:
                    tocados[rel] = novo
            if not a.dry_run:
                gravar('assets/js/dados.js', dados_novo); gravar('feed-google.xml', feed_novo)
                for rel, novo in tocados.items(): gravar(rel, novo)
            alterados = ['assets/js/dados.js', 'feed-google.xml'] + sorted(tocados)
            erros, sobras = verificar(None, precos, {s: v for s, v in trocas.items() if v[0] != v[1]}) if not a.dry_run else ([], [])
            if erros:
                raise RuntimeError('Conferência falhou: ' + ' | '.join(erros))
            avisos = AVISOS_EXTRA + sobras + avisos
            n_sku = sum(len(m) for m in precos.values())
            resumo.append(f'{n_sku} preço(s) de {len(precos)} produto(s) atualizado(s) em {len(alterados)} arquivo(s).')
        else:
            resumo.append('Nenhuma mudança de preço ou promoção para publicar.')
        # loja: WhatsApp, endereço e horários
        try:
            import publicar_loja
            cfg = snap.get('configuracoes') or {}
            base = publicar_loja.ler_base(RAIZ)
            novo_cfg = publicar_loja.mesclar_base(base, cfg)
            if novo_cfg != base:
                al, av2, so = publicar_loja.aplicar_loja(RAIZ, base, cfg, dry=a.dry_run)
                avisos += av2 + so
                if al:
                    resumo.append(f'Dados da loja (WhatsApp, endereço, horários) atualizados em {len(al)} arquivo(s).')
                    alterados = sorted(set(alterados) | set(al))
                if not a.dry_run:
                    publicar_loja.gravar_base(RAIZ, novo_cfg)
                    if 'dados/loja_publicada.json' not in alterados: alterados.append('dados/loja_publicada.json')
        except FileNotFoundError:
            avisos.append('Dados da loja: arquivo de base ausente, não publicado.')
        # estoque
        import publicar_estoque
        n_e = sum(len(m) for m in publicar_estoque.mudancas(P_atual(), snap).values())
        al_e, av_e = publicar_estoque.aplicar(RAIZ, P_atual(), snap, dry=a.dry_run)
        avisos += av_e
        if al_e:
            resumo.append(f'Estoque de {n_e} variação(ões) atualizado em {len(al_e)} arquivo(s).')
            alterados = sorted(set(alterados) | set(al_e))
        # produtos inativos no painel ("Produto ativo" desmarcado): saem do ar
        import publicar_inativos
        _P = P_atual()
        _cods = {n['codigo'] for n in snap['produtos']}
        # cadastrados direto no site (ainda não existem no painel): a publicação não pode tirá-los do ar
        so_site = set(json.loads(ler('dados/somente_site.json')))
        inativos = [p for p in _P if p['f'] not in _cods and p['f'] not in so_site]
        al_i, av_i = publicar_inativos.aplicar(RAIZ, _P, inativos, dry=a.dry_run)
        if al_i and not any(x.startswith('TRAVA') for x in av_i):
            resumo.append(f'{len(inativos)} produto(s) inativo(s) tirado(s) do ar ({len(al_i)} arquivo(s) alterado(s)).')
            alterados = sorted(set(alterados) | set(al_i))
        avisos += av_i
        texto = ' '.join(resumo)
        if avisos:
            texto += '\nNÃO publicado nesta fase (continua como estava no site):\n- ' + '\n- '.join(avisos[:40]) + ('\n- ...' if len(avisos) > 40 else '')
        print(texto)
        if alterados: print('Arquivos:', len(alterados))
        if a.saida: json.dump({'pub_id': pub_id, 'texto': texto, 'arquivos': alterados, 'mudou': bool(alterados)}, open(a.saida, 'w', encoding='utf-8'), ensure_ascii=False)
        return 0
    except Exception as e:
        print('ERRO:', e, file=sys.stderr)
        marcar('erro', str(e))
        return 1


if __name__ == '__main__':
    sys.exit(main())
