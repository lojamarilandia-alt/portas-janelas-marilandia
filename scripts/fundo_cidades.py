#!/usr/bin/env python3
"""Aplica a foto de cada cidade no banner da página dela.
Uso: coloque as fotos em uma pasta com o nome da página sem "portas-e-janelas-" (ex.: juiz-de-fora.jpg)
e rode: python3 scripts/fundo_cidades.py pasta_das_fotos
Sem foto, o banner fica branco. Precisa do Pillow."""
import glob, os, re, sys
from PIL import Image, ImageOps

# crédito exigido pela licença de cada foto: cidade -> (autor, licença, página do arquivo)
CREDITOS = {
    'juiz-de-fora': ('Rcandre', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:Vista_do_centro_de_Juiz_de_Fora-MG.JPG'),
}
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
origem = sys.argv[1] if len(sys.argv) > 1 else None
com_foto = 0
for pagina in sorted(glob.glob(RAIZ + '/portas-e-janelas-*/index.html')):
    s = open(pagina, encoding='utf-8', newline='').read()
    if 'id="vitrineCidade"' not in s:
        continue
    cidade = os.path.basename(os.path.dirname(pagina)).replace('portas-e-janelas-', '')
    destino = f'{RAIZ}/assets/img/cidades/{cidade}.webp'
    fotos = glob.glob(f'{origem}/{cidade}.*') if origem else []
    if fotos:
        im = ImageOps.exif_transpose(Image.open(fotos[0])).convert('RGB')
        im.thumbnail((1200, 1200))
        os.makedirs(os.path.dirname(destino), exist_ok=True)
        im.save(destino, 'WEBP', quality=55, method=6)
    estilo = ''
    if os.path.exists(destino):
        com_foto += 1
        estilo = (' style="background:linear-gradient(90deg,#fff 0,#fff 40%,rgba(255,255,255,.7) 60%,rgba(255,255,255,0) 100%),'
                  f'#fff url(../assets/img/cidades/{cidade}.webp) right center/cover no-repeat"')
    s, n = re.subn(r'(<section class="rounded-2xl bg-white p-4 md:p-6")(?: style="[^"]*")?(><h1)', lambda m: m[1] + estilo + m[2], s)
    assert n == 1, pagina
    # título mais estreito, para não passar por cima da parte nítida da foto
    s = re.sub(r'(<h1 class="text-2xl font-extrabold md:text-3xl")(?: style="[^"]*")?>', lambda m: m[1] + (' style="max-width:42rem">' if estilo else '>'), s, count=1)
    s = re.sub(r'<p class="credito-foto"[^>]*>.*?</p>', '', s)
    if estilo and cidade in CREDITOS:
        autor, lic, url = CREDITOS[cidade]
        cred = (f'<p class="credito-foto" style="text-align:right;font-size:11px;color:#52525b;margin-top:4px">Foto: <a href="{url}" target="_blank" rel="noopener">{autor}, Wikimedia Commons</a> '
                f'(<a href="https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br" target="_blank" rel="noopener">{lic}</a>), recortada e comprimida.</p>')
        s = re.sub(r'(<section class="rounded-2xl bg-white p-4 md:p-6".*?</section>)', lambda m: m[1] + cred, s, count=1, flags=re.S)
    open(pagina, 'w', encoding='utf-8', newline='').write(s)
print(com_foto, 'páginas com foto')
