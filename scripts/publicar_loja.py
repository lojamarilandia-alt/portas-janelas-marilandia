"""Fase 4B-1: propaga WhatsApp, endereço e horários da loja para o site.
Compara a configuração do painel com a última publicada (dados/loja_publicada.json)
e troca só os textos exatos que mudaram."""
import json, os, re, subprocess, urllib.parse

BASE = 'dados/loja_publicada.json'
EXCLUI = ('.git/', 'admin/', 'painel/', 'scripts/', '.github/', 'dados/', 'node_modules/')


def arquivos(raiz):
    out = subprocess.run(['git', 'ls-files'], cwd=raiz, capture_output=True, text=True).stdout.split('\n')
    return [f for f in out if f.endswith(('.html', '.js', '.xml', '.txt', '.json')) and not f.startswith(EXCLUI)]


def fmt_local(loc):
    return loc[:5] + '-' + loc[5:] if len(loc) == 9 else loc[:4] + '-' + loc[4:]


def pares_whatsapp(ant, novo):
    """lista (antigo, novo) em ordem do mais longo para o mais curto."""
    a, n = ant, novo
    la, ln = fmt_local(a[4:]), fmt_local(n[4:])
    return [(a, n),
            (f'+55 {a[2:4]} {la}', f'+55 {n[2:4]} {ln}'),
            (f'({a[2:4]}) {la}', f'({n[2:4]}) {ln}'),
            (f'{a[2:4]} {la}', f'{n[2:4]} {ln}'),
            (a[2:], n[2:])]


def hhmm(t):  # "08:00" -> "08h" / "08:30" -> "08h30"
    h, m = t.split(':')
    return f'{h}h' + ('' if m == '00' else m)


def curto(t):  # "08:00" -> "8h"
    h, m = t.split(':')
    return f'{int(h)}h' + ('' if m == '00' else m)


def frases_horario(h):
    (a1, f1), (a2, f2) = (h[0]['abre'], h[0]['fecha']), (h[1]['abre'], h[1]['fecha'])
    L, C = hhmm, curto
    return [
        f'Atendimento da loja física das {L(a1)} às {L(f1)} de segunda a sexta. Aos sábados, das {L(a2)} às {L(f2)}.',
        f'Seg. a sex., {L(a1)} às {L(f1)}; sáb., {L(a2)} às {L(f2)}',
        f'Funcionamos de segunda a sexta, das {C(a1)} às {C(f1)}, e aos sábados, das {C(a2)} às {C(f2)}.',
        f'De segunda a sexta, das {L(a1)} às {L(f1)}, e aos sábados, das {L(a2)} às {L(f2)}.',
        f'Atendimento de segunda a sexta, das {L(a1)} às {L(f1)}, e aos sábados, das {L(a2)} às {L(f2)}',
    ]


def trocar_horarios(t, ha, hn):
    forma = lambda r, f: (f(r['abre']) + ' às ' + f(r['fecha']))
    def troca(linha, achado):
        for f in (hhmm, curto):
            if achado == forma(ha[linha], f):
                return forma(hn[linha], f)
        return achado
    hora = r'\d{1,2}h(?:\d\d)? às \d{1,2}h(?:\d\d)?'
    def r1(m):
        linha = 1 if re.match(r'(?i)s[áa]b', m.group(1)) else 0
        return m.group(1) + m.group(2) + troca(linha, m.group(3))
    t = re.sub(r'(?i)(segunda a sexta|seg\. a sex\.|s[áa]bados?|s[áa]b\.)((?:</td><td>|[^<.;]){0,30}?)(' + hora + ')', r1, t)
    t = re.sub('(' + hora + ')( de segunda a sexta)', lambda m: troca(0, m.group(1)) + m.group(2), t)
    return t


def horario_ok(h):
    return (isinstance(h, list) and len(h) == 2 and
            h[0]['dias'].strip().lower() == 'segunda a sexta' and h[1]['dias'].strip().lower() in ('sábado', 'sabado'))


def trocar_texto(t, ant, novo, avisos):
    """Aplica as trocas da configuração a um texto; devolve o texto novo."""
    if ant.get('whatsapp') and novo.get('whatsapp') and ant['whatsapp'] != novo['whatsapp']:
        mapa = dict(pares_whatsapp(ant['whatsapp'], novo['whatsapp']))
        padrao = '|'.join(re.escape(k) for k in sorted(mapa, key=len, reverse=True))
        t = re.sub(padrao, lambda m: mapa[m.group(0)], t)
    ea, en = ant.get('endereco', {}), novo.get('endereco', {})
    if ea.get('rua') and en.get('rua') and (ea['rua'] != en['rua'] or ea.get('bairro') != en.get('bairro')):
        if ea.get('bairro') and en.get('bairro'):
            t = re.sub(re.escape(ea['rua']) + r'(\s*[-–,]\s*)' + re.escape(ea['bairro']),
                       lambda m: en['rua'] + m.group(1) + en['bairro'], t)
        q = lambda x: urllib.parse.quote(x, safe='')
        if ea.get('bairro') and en.get('bairro'):
            t = t.replace(q(ea['rua']) + '%2C%20' + q(ea['bairro']), q(en['rua']) + '%2C%20' + q(en['bairro']))
        t = t.replace(q(ea['rua']), q(en['rua']))
        t = t.replace(ea['rua'], en['rua'])
        if ea.get('bairro') and en.get('bairro') and ea['bairro'] != en['bairro']:
            t = re.sub(r'\b' + re.escape(ea['bairro']) + r'\b', en['bairro'], t)
    if ea.get('cep') and en.get('cep') and ea['cep'] != en['cep']:
        t = t.replace(ea['cep'], en['cep'])
    ha, hn = ant.get('horarios'), novo.get('horarios')
    if ha and hn and ha != hn and horario_ok(ha) and horario_ok(hn):
        t = trocar_horarios(t, ha, hn)
        for dia, i in (('Friday', 0), ('Saturday', 1)):
            t = re.sub(r'("dayOfWeek":(?:\[[^\]]*' + dia + r'"?\]|"[^"]*' + dia + r'"?),"opens":")' + re.escape(ha[i]['abre']) + r'(","closes":")' + re.escape(ha[i]['fecha']) + '"',
                       lambda m, i=i: m.group(1) + hn[i]['abre'] + m.group(2) + hn[i]['fecha'] + '"', t)
    return t


def comparar_loja(ant, novo):
    avisos = []
    if ant.get('endereco', {}).get('cidade') != novo.get('endereco', {}).get('cidade') or ant.get('endereco', {}).get('uf') != novo.get('endereco', {}).get('uf'):
        avisos.append('Cidade/UF alterados: ainda não vai ao site.')
    ha, hn = ant.get('horarios'), novo.get('horarios')
    if ha != hn and not (horario_ok(ha or []) and horario_ok(hn or [])):
        avisos.append('Horários: nesta fase só dá para trocar os horários de "Segunda a sexta" e "Sábado" (2 linhas). Mudança não publicada.')
    return avisos


def aplicar_loja(raiz, ant, novo, dry=False):
    """Devolve (arquivos_alterados, avisos, sobras)."""
    avisos = comparar_loja(ant, novo)
    novo = mesclar_base(ant, novo)
    mudou = [k for k in ('whatsapp', 'endereco', 'horarios') if ant.get(k) != novo.get(k)]
    if not mudou:
        return [], avisos, []
    alterados = []
    for rel in arquivos(raiz):
        caminho = os.path.join(raiz, rel)
        try:
            t = open(caminho, encoding='utf-8').read()
        except (UnicodeDecodeError, FileNotFoundError):
            continue
        n = trocar_texto(t, ant, novo, avisos)
        if n != t:
            alterados.append(rel)
            if not dry:
                open(caminho, 'w', encoding='utf-8', newline='').write(n)
    sobras = []
    if not dry and ant.get('whatsapp') != novo.get('whatsapp') and ant.get('whatsapp'):
        for rel in arquivos(raiz):
            try:
                if ant['whatsapp'] in open(os.path.join(raiz, rel), encoding='utf-8').read():
                    sobras.append(f'{rel}: ainda contém o WhatsApp antigo.')
            except Exception:
                pass
    return sorted(alterados), avisos, sobras


def mesclar_base(ant, novo):
    """Baseline novo: só adota o valor novo dos itens que o site sabe aplicar."""
    r = json.loads(json.dumps(ant))
    if novo.get('whatsapp') and re.fullmatch(r'\d{12,13}', novo['whatsapp']): r['whatsapp'] = novo['whatsapp']
    e = novo.get('endereco') or {}
    if e.get('rua') and e.get('bairro') and e.get('cep'): r['endereco'] = {**ant.get('endereco', {}), **e}
    if horario_ok(novo.get('horarios') or []): r['horarios'] = novo['horarios']
    return r


def ler_base(raiz):
    return json.load(open(os.path.join(raiz, BASE), encoding='utf-8'))


def gravar_base(raiz, cfg):
    os.makedirs(os.path.join(raiz, 'dados'), exist_ok=True)
    json.dump(cfg, open(os.path.join(raiz, BASE), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
