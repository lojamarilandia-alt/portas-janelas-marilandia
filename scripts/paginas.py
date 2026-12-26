"""Qual é a página de cada produto. O endereço guardado no painel ("h") às vezes é antigo e só redireciona;
a página que o cliente abre é a do campo "u" (produtos/x/ ou produtos/x.html)."""
import re
from collections import Counter


def pagina(p):
    """Arquivo da página do produto."""
    u = p.get('u') or f'produtos/{p["h"]}/'
    return u + 'index.html' if u.endswith('/') else u


def endereco(p):
    """Endereço da página no site, sem o domínio (termina em / ou .html)."""
    return re.sub(r'index\.html$', '', pagina(p))


def _nome(caminho):
    return re.sub(r'\.html$', '', re.sub(r'/(index\.html)?$', '', caminho)).rsplit('/', 1)[-1]


class Paginas:
    """Reconhece o produto a partir de um link. Quando dois produtos dividem o nome
    (x/ e x.html são páginas diferentes), a terminação do link decide."""

    def __init__(self, P):
        nomes = Counter(_nome(endereco(p)) for p in P)
        self.repetidos = {n for n, q in nomes.items() if q > 1}
        self.por_nome, self.exato = {}, {}
        for p in P:
            n = _nome(endereco(p))
            if n in self.repetidos:
                self.exato[endereco(p).rsplit('produtos/', 1)[-1]] = p['f']
            else:
                self.por_nome[n] = p['f']
        for p in P:   # endereços antigos, que só redirecionam
            if p['h'] not in self.repetidos:
                self.por_nome.setdefault(p['h'], p['f'])

    def codigo(self, href):
        h = re.sub(r'/index\.html$', '/', href.split('#')[0].split('?')[0])
        n = _nome(h)
        if n in self.repetidos:
            return self.exato.get(n + ('.html' if h.endswith('.html') else '/'))
        return self.por_nome.get(n)

    def ambiguo(self, p):
        return _nome(endereco(p)) in self.repetidos


def id_no_feed(feed, p, sku):
    """Produtos de uma opção só estão no Google com o código do produto (p106), não com o SKU.
    Os códigos do Google não mudam: trocar um id cria um produto novo e perde o histórico."""
    for i in (sku, p['f']):
        if f'<g:id>{i}</g:id>' in feed:
            return i
    return None
