"""Estima o peso de cada produto (kg) a partir do tipo e das medidas de cada variação.

Densidades de referência (kg por m² de vão), tiradas de fichas técnicas de lojas
(Telhanorte, MadeiraMadeira, Casas Bahia, Extra) pesquisadas em 08/12/2026:
- porta de alumínio de giro 210x80: 14,4 a 22 kg  -> 11 kg/m²
- porta de alumínio de correr 3 folhas 210x120: 44 a 45 kg -> 14 kg/m² (linhas mais leves)
- janela de alumínio 4 folhas 100x120: 12 a 19 kg -> 12 kg/m²
- janela de alumínio veneziana 6 folhas 100x120: 19,4 kg -> 16 kg/m²
- maxim-ar alumínio 60x60: 6,15 a 7 kg -> 17 kg/m² (mínimo 3 kg)
- janela de aço 4 folhas 100x150 com grade: 24,8 kg -> 17 kg/m²
- janela de aço veneziana 6 folhas 100x150: 42,3 kg -> 26 kg/m²
- porta de aço postigo 215x90: 33 kg -> 17 kg/m²
- porta de aço de correr 4 folhas 213x200: 71 a 86 kg -> 18 kg/m²
- folha de porta maciça angelim 210x80: 30 a 37 kg -> 20 kg/m²
- folha semioca 210x80: 11 a 15 kg -> 7,5 kg/m²
- kit porta pronta (folha semioca + batente + ferragens) 210x82: 19 kg -> 11 kg/m²
- porta pivotante maciça com batente 120x210: 87 kg -> 30 kg/m²
- jogo de batente tauari 12/13/16/18/19 cm: 13 / 14,5 / 17,5 / 19,6 / 21,6 kg
"""
import json, re, sys

P = json.load(open(sys.argv[1]))


def dims(name, title):
    """Retorna (altura_m, largura_m) da variação, ou None."""
    s = name.replace(' ', '')
    m = re.search(r'(\d+(?:,\d+)?)[xX×](\d+(?:,\d+)?)', s)
    if m:
        a, b = [float(v.replace(',', '.')) for v in m.groups()]
        a = a / 100 if a > 5 else a
        b = b / 100 if b > 5 else b
        return a, b
    m = re.search(r'(\d+)\s*cm', name) or re.match(r'(\d+)\s*-', name)
    if m and 'porta' in title.lower():
        return 2.10, int(m.group(1)) / 100
    return None


def rule(t):
    """(kg_por_m2, minimo_kg, medida_padrao (alt, larg)) pelo título."""
    t = t.lower()
    aco = 'aço' in t or 'vitralfer' in t or 'veneza com estampa' in t or 'veneziana pop' in t or 'laminada preta' in t or 'realiza' in t or 'social com vidro e grade' in t
    alu = 'alumínio' in t or 'aluminio' in t or 'lambril' in t or 'palheta' in t or 'brilhante' in t or 'bergamo' in t or 'vão total' in t or 'slim' in t
    madeira = any(k in t for k in ['angelim', 'eucalipto', 'tauari', 'mogno', 'cedro', 'sucupira', 'prancheta', 'couro', 'calha', 'madeira', 'pvc', 'ecomadeira', 'primer'])
    if 'maxi-ar' in t or 'basculante' in t or 'seteira' in t:
        return (22 if madeira and not alu else 17), 3, (0.6, 0.6)
    if 'janela' in t or 'vitrô' in t:
        if madeira and not alu:
            return 22, 8, (1.0, 1.2)
        if aco:
            return (26 if 'veneziana' in t else 17), 10, (1.0, 1.2)
        return (16 if ('veneziana' in t or 'persiana' in t or 'lambril' in t) else 12), 6, (1.0, 1.2)
    if 'porta' in t or 'folha' in t:
        correr = 'correr' in t or 'folhas' in t and 'aço' in t
        if 'pivotante' in t and madeira and not alu:
            return 30, 30, (2.1, 1.0)
        if aco:
            return (18 if correr else 17), 20, ((2.15, 2.0) if correr else (2.15, 0.85))
        if alu and not madeira or 'lambril' in t:
            return (14 if 'correr' in t else 11), 10, ((2.1, 1.6) if 'correr' in t else (2.1, 0.8))
        if 'pronta' in t or 'kit porta' in t or 'batente' in t:
            return 11, 15, (2.14, 0.84)
        if 'semioca' in t or 'lisa frisada mogno' in t:
            return 7.5, 10, (2.1, 0.8)
        if 'prancheta' in t or 'calha' in t:
            return 9, 12, (2.1, 0.82)
        return 20, 20, (2.1, 0.82)  # folha maciça
    return None


FIXOS = {  # peso por variação (kg) de itens que não dependem de área
    'Alisar Madeira Angelim': {'5cm': 4, '7cm': 5.5},
    'Alisar Sucupira': {'5cm': 4, '7cm': 5.5},
    'Marco Angelim': {'13cm': 14.5, '14cm': 15, '16cm': 17.5, '18cm': 19.6, '20cm': 21.6},
    'Marco Sucupira': {'14cm': 15, '16cm': 17.5, '18cm': 19.6},
    'Marco Eucalipto 14cm': {'': 15},
    'Filete Sucupira ou Angelim Par': {'': 1.5},
    'Fechadura de Sobrepor': {'': 1.2},
    'Cola de Contato': {'75g': 0.15, '200g': 0.3},
    'Cola de Sapateiro 750g': {'': 0.85},
    'Dobradiça Solufer': {'Simples': 0.4, 'Com anel': 0.5, 'Com anel reforçada': 0.7},
    'Espuma Expansiva 500ml': {'': 0.6},
    'Prego 1kg': {'*': 1.05},
    'Puxador Cromado': {'30cm': 0.4, '80cm': 0.9, '1,00m': 1.1},
    'Verniz Copal Incolor': {'900ml': 1.0, '3,6L': 3.8},
    'Verniz Imbuia': {'900ml': 1.0, '3,6L': 3.8},
    'Seladora para Madeira': {'900ml': 1.0, '3,6L': 3.8},
    'Trincha': {'*': 0.15},
    'Rolo de Espuma': {'*': 0.1},
    'Escada Doméstica': {f'{n} degraus': round(1.2 * n, 1) for n in range(3, 10)},
    'Escada Extensiva': {'2x8 degraus': 14, '2x9 degraus': 16, '2x12 degraus': 21},
    'Kit para Porta de Correr': {'Só o kit': 3, 'Com porta 82cm': 16, 'Com porta 92cm': 18, 'Com porta 100cm': 19},
    'Alçapão Metalon': {'60x60': 8, '60x80': 10},
    'Conjunto Mesa 3m e 2 Bancos sem Encosto Madeira Maciça Angelim': {'': 180},
    'Porta de Madeira Angelim 1404 Pivotante Marco de 18cm Alisar de 7cm': {'*': 75},
    'Porta Mista com Postigo e Grade': {'*': 18.5},
    'Porta Lisa com Primer e Batente 16 cm': {'65x214': 27, '75x214': 29},
    'Porta Pivotante Tauari PSM 1400': {'*': 46},
}
# medidas padrão para portas sem medida na variação (largura em m)
LARG_PADRAO = {'Porta Social com Vidro e Grade': (2.1, 1.6), 'Porta de Correr 2 Folhas em Aço com Grade e Vidro': (2.15, 1.6),
               'Porta de Correr 2 Folhas (1 Fixa) em Aço com Grade Corrente sem Vidro': (2.15, 1.6),
               'Porta Aço Correr 3 Folhas': (2.15, 1.5), 'Porta de Aço Quadriculada 2 Folhas': (2.15, 1.6),
               'Porta de Aço Quadriculada 4 Folhas': (2.15, 2.0), 'Porta de Aço com Grade 2 Metros': (2.15, 2.0),
               'Porta de Aço de Correr com Postigo e Grade Mosaico 4 Folhas': (2.13, 2.0),
               'Porta para Vestiário de Alumínio': (2.1, 0.6), 'Porta Calha': (2.1, 0.82),
               'Porta Prancheta': None}

res = []
for x in P:
    t = x['title']
    pesos = []
    for n in (x['names'] or ['']):
        w = None
        if t in FIXOS:
            f = FIXOS[t]
            w = f.get(n, f.get('*', f.get('')))
        else:
            r = rule(t)
            d = dims(n, t)
            if t == 'Porta Prancheta':
                d = (2.1, 1.0) if '90 a 100' in n else (2.1, 0.82)
            if d is None:
                d = LARG_PADRAO.get(t) or (r[2] if r else None)
            if r and d:
                a, l = d
                if 'porta' in t.lower() and a < 1.5 and l > 1.5:  # veio largura x altura
                    a, l = l, a
                w = max(r[1], r[0] * a * l)
        if w is None:
            raise SystemExit(f'sem regra: {t} / {n}')
        pesos.append(round(w, 1))
    res.append(dict(id=x['id'], page=x['page'], title=t, min=min(pesos), max=max(pesos), pesos=pesos, names=x['names']))

json.dump(res, open(sys.argv[2], 'w'), ensure_ascii=False, indent=0)
for r in res:
    print(f"{r['min']:6.1f} {r['max']:6.1f}  {r['title'][:70]}")
