"""Tabela de frete por peso para fora da Grande BH: política, llms.txt e JSON-LD dos produtos."""
import json, re, glob

FAIXAS = [(5, 'até 5 kg', (35, 45, 65)), (15, 'de 5 a 15 kg', (60, 85, 130)), (30, 'de 15 a 30 kg', (110, 150, 230)),
          (60, 'de 30 a 60 kg', (180, 250, 380)), (100, 'de 60 a 100 kg', (280, 380, 580))]
REG = [('rest-mg', 'Demais cidades de MG', None),
       ('se-sul-co', 'Sudeste, Sul e Centro-Oeste', ['SP', 'RJ', 'ES', 'PR', 'SC', 'RS', 'GO', 'DF', 'MT', 'MS']),
       ('ne-n', 'Nordeste e Norte', ['BA', 'SE', 'AL', 'PE', 'PB', 'RN', 'CE', 'PI', 'MA', 'PA', 'AP', 'AM', 'RR', 'AC', 'RO', 'TO'])]
BASE = 'https://portasejanelasmarilandia.com.br/'
DIAS = ["https://schema.org/" + d for d in ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']]


def faixa(peso):
    for lim, _, v in FAIXAS:
        if peso <= lim:
            return v
    return None


def detalhe(i, valor, peso):
    rid, nome, ufs = REG[i]
    if ufs is None:
        dest = {"@type": "DefinedRegion", "addressCountry": "BR",
                "postalCodeRange": {"@type": "PostalCodeRangeSpecification", "postalCodeBegin": "32700-000", "postalCodeEnd": "39999-999"}}
    else:
        dest = {"@type": "DefinedRegion", "addressCountry": "BR", "addressRegion": ufs}
    return {"@type": "OfferShippingDetails", "shippingLabel": f"Transportadora - {nome} (peso até {peso:g} kg)",
            "shippingRate": {"@type": "MonetaryAmount", "value": f"{valor:.2f}", "currency": "BRL"},
            "shippingDestination": dest,
            "deliveryTime": {"@type": "ShippingDeliveryTime",
                             "handlingTime": {"@type": "QuantitativeValue", "minValue": 0, "maxValue": 1, "unitCode": "DAY"},
                             "transitTime": {"@type": "QuantitativeValue", "minValue": 3, "maxValue": 6, "unitCode": "DAY"},
                             "businessDays": {"@type": "OpeningHoursSpecification", "dayOfWeek": DIAS}}}


# pesos anunciados no feed, por link
feed = open('feed-google.xml', encoding='utf-8').read()
peso_link = {}
for it in re.findall(r'<item>.*?</item>', feed, re.S):
    link = re.search(r'<g:link>([^<]*)<', it).group(1)
    peso_link[link.replace(BASE, '')] = float(re.search(r'<g:shipping_weight>([\d.]+) kg', it).group(1))

n = 0
for f, peso in peso_link.items():
    s = open(f, encoding='utf-8').read()
    b = re.findall(r'<script type="application/ld\+json">(.*?)</script>', s, re.S)[0]
    d = json.loads(b)
    prod = [x for x in d['@graph'] if x.get('@type') == 'Product'][0]
    v = faixa(peso)
    if v is None:
        continue  # acima de 100 kg: orçamento
    extras = [detalhe(i, v[i], next(l for l, _, vv in FAIXAS if vv == v)) for i in range(3)]
    o = prod['offers']
    for off in o.get('offers', [o]):
        sd = off.get('shippingDetails')
        if isinstance(sd, list):
            continue
        off['shippingDetails'] = [sd] + extras
    s = s.replace(b, json.dumps(d, ensure_ascii=False, separators=(',', ':')), 1)
    open(f, 'w', encoding='utf-8').write(s)
    n += 1
print('produtos com frete Brasil:', n)

# política de entrega
f = 'politica-de-retirada-entrega-e-trocas/index.html'
s = open(f, encoding='utf-8').read()
linhas = ''.join(f'<tr><td>{nome}</td><td>R$ {v[0]},00</td><td>R$ {v[1]},00</td><td>R$ {v[2]},00</td></tr>' for _, nome, v in FAIXAS)
tabela = ('<h3 id="frete-brasil">Frete para fora da Grande BH (por peso do produto)</h3>'
          '<table class="bl-tab"><thead><tr><th>Peso</th><th>Demais cidades de MG</th><th>Sudeste, Sul e Centro-Oeste</th><th>Nordeste e Norte</th></tr></thead>'
          f'<tbody>{linhas}<tr><td>acima de 100 kg</td><td colspan="3">Orçamento pelo WhatsApp</td></tr></tbody></table>'
          '<p>Envio por transportadora para todo o Brasil, com prazo de 3 a 7 dias úteis. O peso aproximado de cada produto aparece na ficha técnica da página dele. '
          'Pedidos com mais de um produto: o frete é calculado pelo peso total.</p>')
old_li = '<li><b>Demais cidades de Minas Gerais:</b> entrega da própria loja, com frete combinado pelo WhatsApp depois que você informa a cidade.</li>'
assert old_li in s
s = s.replace(old_li, '<li><b>Demais cidades de Minas Gerais e outros estados:</b> entrega da própria loja, com frete pela tabela de peso abaixo.</li>')
old_p = 'Na Grande BH, a entrega é feita no mesmo dia ou no dia útil seguinte; para as demais cidades, o prazo é informado pela loja pelo WhatsApp.</p>'
assert old_p in s
s = s.replace(old_p, 'Na Grande BH, a entrega é feita no mesmo dia ou no dia útil seguinte; para as demais cidades, o prazo é de 3 a 7 dias úteis.</p>' + tabela)
old_faq = 'Para as demais cidades de Minas Gerais, o frete e o prazo são combinados pelo WhatsApp.'
assert s.count(old_faq) == 2
s = s.replace(old_faq, 'Para o resto de Minas Gerais a entrega é da própria loja; para outros estados, o envio é por transportadora, com frete pela tabela de peso desta página e prazo de 3 a 7 dias úteis.')
for b in re.findall(r'<script type="application/ld\+json">(.*?)</script>', s, re.S):
    json.loads(b)
open(f, 'w', encoding='utf-8').write(s)

# llms.txt
f = 'llms.txt'
s = open(f, encoding='utf-8').read()
s = s.replace('e entrega da própria loja para todo o estado de Minas Gerais, com frete e prazo informados pelo WhatsApp antes do pedido.',
              'e envio por transportadora para todo o Brasil em 3 a 7 dias úteis, com frete por faixa de peso (tabela em https://portasejanelasmarilandia.com.br/politica-de-retirada-entrega-e-trocas/#frete-brasil).')
s = re.sub(r'(- Frete: [^\n]*?)demais cidades de MG com frete combinado\.', r'\1demais cidades de MG com entrega da própria loja e outros estados por transportadora, com frete por faixa de peso.', s)
open(f, 'w', encoding='utf-8').write(s)
print('ok')
