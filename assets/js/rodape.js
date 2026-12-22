// Rodapé no celular: cada grupo de links vira uma barra que abre e fecha.
(function () {
  if (!matchMedia('(max-width: 767px)').matches) return;
  var grade = document.querySelector('footer .grid.md\\:grid-cols-5');
  if (!grade) return;
  var css = document.createElement('style');
  css.textContent = '#rdAcordeao{display:flex;flex-direction:column;gap:2px;margin:0 -.5rem}' +
    '#rdAcordeao details{background:#FFD100;border-radius:.6rem;color:#18181B}' +
    '#rdAcordeao summary{display:flex;justify-content:space-between;align-items:center;min-height:3.75rem;padding:0 1.1rem;cursor:pointer;list-style:none}' +
    '#rdAcordeao summary::-webkit-details-marker{display:none}' +
    '#rdAcordeao summary h3{margin:0;font-size:1rem;font-weight:800;color:#18181B}' +
    '#rdAcordeao summary::after{content:"";width:.55rem;height:.55rem;border:solid #18181B;border-width:0 2px 2px 0;transform:rotate(45deg);transition:transform .2s}' +
    '#rdAcordeao details[open] summary::after{transform:rotate(225deg)}' +
    '#rdAcordeao .rd-corpo{margin:0 3px 3px;border-radius:0 0 .45rem .45rem;background:#18181B;color:#d4d4d8;padding:1rem 1.1rem 1.25rem;line-height:1.7}';
  document.head.appendChild(css);
  var caixa = document.createElement('div');
  caixa.id = 'rdAcordeao';
  var colunas = Array.prototype.filter.call(grade.children, function (c) { return c.querySelector(':scope > h3'); });
  colunas.forEach(function (coluna) {
    var corpo;
    Array.prototype.slice.call(coluna.children).forEach(function (el) {
      if (el.tagName === 'H3') {
        var d = document.createElement('details'), s = document.createElement('summary');
        corpo = document.createElement('div');
        corpo.className = 'rd-corpo';
        el.className = '';
        s.appendChild(el); d.appendChild(s); d.appendChild(corpo); caixa.appendChild(d);
      } else if (corpo) corpo.appendChild(el);
    });
  });
  if (!colunas.length) return;
  grade.insertBefore(caixa, colunas[0]);
  colunas.forEach(function (c) { c.remove(); });
})();

// esconde o botão flutuante quando a assinatura aparece, para não tampar o número
(function () {
  var faixa = document.getElementById('assinatura'), botao = document.querySelector('a.zap.fixed');
  if (!faixa || !botao || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(function (e) {
    botao.style.visibility = e[0].isIntersecting && innerWidth < 768 ? 'hidden' : '';
  }).observe(faixa);
})();

// Barra flutuante do celular: catálogo, WhatsApp e compartilhar.
(function () {
  if (document.getElementById('navFlut')) return;
  var lang = (document.documentElement.lang || 'pt').slice(0, 2);
  var T = { pt: ['Buscar produto', 'Tire sua dúvida no WhatsApp', 'Compartilhar esta página', 'Link copiado'],
            en: ['Search', 'Ask on WhatsApp', 'Share this page', 'Link copied'],
            es: ['Buscar producto', 'Consultar por WhatsApp', 'Compartir esta página', 'Enlace copiado'] }[lang];
  if (!T) return;
  var css = document.createElement('style');
  css.textContent = '#navFlut{display:none}' +
    '@media(max-width:767px){' +
    '#navFlut{position:fixed;left:0;right:0;bottom:calc(12px + env(safe-area-inset-bottom));z-index:45;display:flex;justify-content:center;gap:8px;padding:0 12px;pointer-events:none}' +
    '#navFlut>a,#navFlut>button{pointer-events:auto;flex:none;width:3.5rem;height:3.5rem;border-radius:1.15rem;border:0;background:#fff;color:#18181B;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 20px rgba(0,0,0,.22);cursor:pointer}' +
    '#navFlut .nf-zap{flex:0 1 auto;width:auto;min-width:0;gap:.4rem;padding:0 .7rem;background:#16a34a;color:#fff;font-size:.8125rem;font-weight:700;text-decoration:none;white-space:nowrap}' +
    '#navFlut .nf-zap svg{width:1.35rem;height:1.35rem;flex:none}' +
    '@media(max-width:359px){#navFlut{gap:6px}#navFlut .nf-zap{font-size:.75rem;padding:0 .6rem}}' +
    '#navFlut svg{width:1.7rem;height:1.7rem}' +
    'a.zap.fixed,#cz-barra,#barraCompra{display:none!important}' +
    'body{padding-bottom:5.25rem}}';
  document.head.appendChild(css);
  var traco = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
  var nav = document.createElement('nav');
  nav.id = 'navFlut';
  nav.innerHTML =
    '<a class="nf-zap" href="https://wa.me/5531972592933" target="_blank" rel="noopener" aria-label="' + T[1] + '"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.98L2 22l5.16-1.5A9.9 9.9 0 1 0 12.04 2zm0 18.1a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.06.9.92-2.98-.2-.31a8.2 8.2 0 1 1 6.82 3.72zm4.5-6.14c-.25-.12-1.46-.72-1.69-.8-.22-.08-.39-.12-.55.12-.16.25-.64.8-.78.97-.14.16-.29.18-.53.06-.25-.12-1.04-.38-1.98-1.22-.73-.65-1.23-1.46-1.37-1.7-.14-.25-.01-.38.11-.5.11-.11.25-.29.37-.43.12-.14.16-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.55-1.34-.76-1.83-.2-.48-.4-.42-.55-.42h-.47c-.16 0-.43.06-.66.31-.22.25-.86.84-.86 2.05s.89 2.38 1.01 2.54c.12.17 1.74 2.66 4.22 3.73.59.25 1.05.4 1.41.52.59.19 1.13.16 1.56.1.47-.07 1.46-.6 1.67-1.17.2-.58.2-1.07.14-1.18-.06-.1-.22-.16-.47-.28z"/></svg><span>' + T[1] + '</span></a>' +
    '<button type="button" aria-label="' + T[2] + '"><svg ' + traco + '><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg></button>' +
    '<button type="button" class="nf-casa" aria-label="' + T[0] + '"><svg ' + traco + '><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg></button>';
  document.body.appendChild(nav);
  var zap = nav.querySelector('.nf-zap');
  // usa a mesma mensagem (produto, cidade) que a página já prepara
  zap.addEventListener('click', function () {
    if (zap.dataset.form) return;
    var antigo = document.querySelector('#cz-barra .cz-zap[href*="wa.me"]') || document.querySelector('a.zap.fixed[href*="wa.me"]');
    if (antigo) zap.href = antigo.href;
  });
  var bt = nav.querySelector('button');
  bt.onclick = function () {
    var url = location.href.split('#')[0];
    if (navigator.share) { navigator.share({ title: document.title, url: url }).catch(function () {}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { alert(T[3]); });
  };
  // não tampa a assinatura no fim da página
  var faixa = document.getElementById('assinatura');
  if (faixa && 'IntersectionObserver' in window) new IntersectionObserver(function (e) {
    nav.style.visibility = e[0].isIntersecting ? 'hidden' : '';
  }).observe(faixa);
})();

// Página de produto: preço e pagamento num cartãozinho acima do botão do WhatsApp.
(function () {
  var preco = document.getElementById('ppPreco'), nav = document.getElementById('navFlut');
  if (!preco || !nav) return;
  var css = document.createElement('style');
  css.textContent = '#navPreco{position:absolute;left:12px;bottom:calc(100% + 8px);background:#fff;color:#18181B;border-radius:999px;padding:.2rem .6rem;white-space:nowrap;box-shadow:0 6px 20px rgba(0,0,0,.22);line-height:1.25}' +
    '#navPreco b{margin-right:.4rem;font-size:.8rem;font-weight:800}#navPreco span{font-size:.65rem;font-weight:700;color:#166534}';
  document.head.appendChild(css);
  var cartao = document.createElement('div');
  cartao.id = 'navPreco';
  cartao.innerHTML = '<b></b><span>até 10x ou desconto à vista</span>';
  nav.appendChild(cartao);
  // acompanha a medida escolhida
  function atualiza() {
    var t = preco.textContent.replace(/\s+/g, ' ').trim();
    cartao.firstChild.textContent = t;
    cartao.style.display = /\d/.test(t) ? '' : 'none';
  }
  new MutationObserver(atualiza).observe(preco, { childList: true, characterData: true, subtree: true });
  atualiza();
})();

// Na página de produto o botão do WhatsApp convida a consultar medida e frete.
(function () {
  var frase = document.querySelector('#navFlut .nf-zap span');
  if (frase && document.getElementById('ppPreco') && (document.documentElement.lang || 'pt').slice(0, 2) === 'pt')
    frase.textContent = 'Consultar medida e frete';
})();

// A janela do produto (home e categorias) usa os mesmos botões flutuantes.
(function () {
  var modal = document.getElementById('modal'), nav = document.getElementById('navFlut');
  if (!modal || !nav || (document.documentElement.lang || 'pt').slice(0, 2) !== 'pt') return;
  var css = document.createElement('style');
  css.textContent = '@media(max-width:767px){' +
    '#modal #czJanela{transform:none!important;left:0!important;right:0!important;padding:0 12px;justify-content:center;gap:8px!important}' +
    '#modal #czJanela>a,#modal #czJanela>button{pointer-events:auto!important;flex:none!important;width:3.5rem!important;height:3.5rem!important;border-radius:1.15rem!important;border:0;background:#fff!important;color:#18181B!important;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 20px rgba(0,0,0,.22)!important}' +
    '#modal #czJanela>a.nf-zap{flex:0 1 auto!important;width:auto!important;min-width:0;gap:.4rem;padding:0 .7rem;background:#16a34a!important;color:#fff!important;font-size:.8125rem!important;font-weight:700;white-space:nowrap;text-decoration:none}' +
    '#modal #czJanela svg{width:1.7rem;height:1.7rem}#modal #czJanela>a.nf-zap svg{width:1.35rem;height:1.35rem;flex:none}' +
    '#modal{padding-bottom:6.5rem}' +
    '#czPreco{position:absolute;left:12px;bottom:calc(100% + 8px);background:#fff;color:#18181B;border-radius:999px;padding:.2rem .6rem;white-space:nowrap;box-shadow:0 6px 20px rgba(0,0,0,.22)}' +
    '#czPreco b{margin-right:.4rem;font-size:.8rem;font-weight:800}#czPreco span{font-size:.65rem;font-weight:700;color:#166534}}' +
    '@media(min-width:768px){#czPreco,#czJanela .nf-casa{display:none!important}}';
  document.head.appendChild(css);
  // se a janela abriu antes de o site terminar de carregar, a barra não vem pronta: cria aqui
  function cria() {
    var titulo = modal.querySelector('h1, h2');
    if (!titulo) return null;
    var link = modal.querySelector('a[href*="produtos/"]');
    var url = link ? new URL(link.getAttribute('href'), location.href).href : location.href;
    var nome = titulo.textContent.trim();
    var barra = document.createElement('div');
    barra.id = 'czJanela';
    barra.style.cssText = 'position:fixed;bottom:calc(12px + env(safe-area-inset-bottom));z-index:60;display:flex;align-items:center';
    barra.innerHTML = '<a target="_blank" rel="noopener"></a><button type="button" aria-label="Compartilhar este produto"></button>';
    barra.firstChild.href = 'https://wa.me/5531972592933?text=' + encodeURIComponent('Olá! Vi "' + nome + '" no site e quero um orçamento.\nMinha cidade: (informar)\nMedida do vão: (informar)\nLink: ' + url);
    barra.lastChild.onclick = function () {
      if (navigator.share) navigator.share({ title: nome, url: url }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(url);
    };
    modal.appendChild(barra);
    return barra;
  }
  function monta() {
    if (!matchMedia('(max-width: 767px)').matches || !modal.open) return;
    var barra = modal.querySelector('#czJanela');
    if (!barra) barra = cria();
    if (!barra || barra.dataset.nova) return;
    barra.dataset.nova = '1';
    var zap = barra.querySelector('a'), comp = barra.querySelector('button');
    zap.className = 'nf-zap';
    zap.href = '#consultar'; zap.removeAttribute('target');
    zap.innerHTML = nav.querySelector('.nf-zap svg').outerHTML + '<span>Consultar medida e frete</span>';
    comp.innerHTML = nav.querySelector('button svg').outerHTML;
    var casa = nav.querySelector('.nf-casa').cloneNode(true);
    barra.appendChild(casa);
    var preco = Array.prototype.find.call(modal.querySelectorAll('p,span,strong,b,div'), function (e) {
      return !e.children.length && /^R\$\s*[\d.]+,\d\d$/.test(e.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) >= 24;
    });
    if (preco) {
      var c = document.createElement('div');
      c.id = 'czPreco';
      c.innerHTML = '<b></b><span>até 10x ou desconto à vista</span>';
      c.firstChild.textContent = preco.textContent.trim();
      barra.appendChild(c);
    }
  }
  new MutationObserver(monta).observe(modal, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] });
  addEventListener('load', monta);
  monta();
})();

// Fora da página de produto: três botões discretos, só com ícones, no centro.
(function () {
  var nav = document.getElementById('navFlut');
  if (!nav || document.getElementById('ppPreco')) return;
  nav.className = 'nf-limpo';
  var css = document.createElement('style');
  css.textContent = '@media(max-width:767px){' +
    '#navFlut.nf-limpo>a,#navFlut.nf-limpo>button{width:2.6rem;height:2.6rem;border-radius:.85rem}' +
    '#navFlut.nf-limpo svg{width:1.25rem;height:1.25rem}' +
    '#navFlut.nf-limpo>a.nf-zap{flex:none;width:2.6rem;padding:0;background:#fff;color:#16a34a}' +
    '#navFlut.nf-limpo>a.nf-zap svg{width:1.4rem;height:1.4rem}' +
    '#navFlut.nf-limpo>a.nf-zap span{display:none}}';
  document.head.appendChild(css);
})();

// Produto (página e janela): botões menores.
(function () {
  var css = document.createElement('style');
  css.textContent = '@media(max-width:767px){' +
    '#navFlut:not(.nf-limpo)>a,#navFlut:not(.nf-limpo)>button,#modal #czJanela>a,#modal #czJanela>button{width:2.75rem!important;height:2.75rem!important;border-radius:.9rem!important}' +
    '#navFlut:not(.nf-limpo)>a.nf-zap,#modal #czJanela>a.nf-zap{width:auto!important;font-size:.75rem!important}' +
    '#navFlut:not(.nf-limpo) svg,#modal #czJanela svg{width:1.3rem!important;height:1.3rem!important}' +
    '#navFlut:not(.nf-limpo)>a.nf-zap svg,#modal #czJanela>a.nf-zap svg{width:1.1rem!important;height:1.1rem!important}' +
    '#navPreco,#czPreco{padding:.1rem .55rem!important}#navPreco b,#czPreco b{font-size:.75rem!important}#navPreco span,#czPreco span{font-size:.62rem!important}}';
  document.head.appendChild(css);
})();

// Conta os toques em cada botão flutuante (aba "Botões do celular" no painel).
(function () {
  var tag = document.querySelector('script[src*="rastreador.js"]');
  if (!tag || !tag.dataset.url || !/(^|\.)portasejanelasmarilandia\.com\.br$/.test(location.hostname)) return;
  if (navigator.doNotTrack === '1' || navigator.globalPrivacyControl || navigator.webdriver) return;
  window.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('#navFlut>a, #navFlut>button, #czJanela>a, #czJanela>button');
    if (!el) return;
    try { if (localStorage.getItem('mrl_ignorar') === '1') return; } catch (err) {}
    // no banco a lupa continua com o nome antigo ('casinha'); o painel mostra como Lupa
    var botao = el.classList.contains('nf-casa') ? 'casinha' : el.tagName === 'BUTTON' ? 'compartilhar' : 'whatsapp';
    fetch(tag.dataset.url + '/rest/v1/rpc/track_botao', {
      method: 'POST', keepalive: true,
      headers: { apikey: tag.dataset.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_botao: botao, p_path: location.pathname + (/^#produto-/.test(location.hash) ? location.hash : '') })
    }).catch(function () {});
  }, true);
})();

// Lupa: abre um campo de busca com o teclado, sem sair da página.
(function () {
  var form = document.getElementById('busca'), campo = document.getElementById('q');
  if (!form || !campo || typeof HTMLDialogElement === 'undefined') return;
  var css = document.createElement('style');
  css.textContent = '#lupaDlg{margin:12px auto auto;width:calc(100% - 24px);max-width:30rem;border:0;border-radius:1.15rem;padding:.75rem;box-shadow:0 12px 40px rgba(0,0,0,.3)}' +
    '#lupaDlg::backdrop{background:rgba(0,0,0,.45)}' +
    '#lupaDlg form{display:flex;gap:.5rem}' +
    '#lupaDlg input{flex:1;min-width:0;height:2.9rem;border:2px solid #e4e4e7;border-radius:.85rem;padding:0 .8rem;font-size:1rem;color:#18181B}' +
    '#lupaDlg button{height:2.9rem;border:0;border-radius:.85rem;padding:0 1rem;background:#FFD100;color:#18181B;font-weight:800}' +
    '#lupaDlg a{display:block;text-align:center;padding:.75rem 0 .15rem;font-weight:700;font-size:.9rem;color:#18181B;text-decoration:underline}';
  document.head.appendChild(css);
  var dlg = document.createElement('dialog');
  dlg.id = 'lupaDlg';
  dlg.setAttribute('aria-label', 'Buscar produto');
  dlg.innerHTML = '<form><input type="search" enterkeyhint="search" placeholder="O que você procura?" aria-label="Buscar produto"><button>Buscar</button></form><a href="/produtos/">Ver todos os produtos</a>';
  document.body.appendChild(dlg);
  var entrada = dlg.querySelector('input');
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  dlg.querySelector('form').onsubmit = function (e) {
    e.preventDefault();
    var termo = entrada.value.trim();
    if (!termo) return;
    dlg.close();
    var modal = document.getElementById('modal');
    if (modal && modal.open) modal.close();
    campo.value = termo;
    form.requestSubmit();
  };
  document.addEventListener('click', function (e) {
    if (!e.target.closest || !e.target.closest('.nf-casa')) return;
    entrada.value = '';
    dlg.showModal();
    entrada.focus();
  });
})();

// Celular: "Leve junto" no produto, menos botões de WhatsApp e carrinho com botões flutuantes
(function () {
  if (!matchMedia('(max-width: 767px)').matches) return;

  var num = function (t) { var m = String(t).match(/R\$\s*([\d.]+,\d{2})/); return m ? parseFloat(m[1].replace(/\./g, '').replace(',', '.')) : 0; };
  var brl = function (n) { return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); };
  var cheio = 'display:block;width:100%;margin-top:.6rem;background:#128c4b;color:#fff;font-weight:700;font-size:.875rem;padding:.65rem;border:0;border-radius:999px';

  function leveJunto() {
    if (!document.body.getAttribute('data-produto')) return;
    var css = document.createElement('style');
    css.textContent = 'body[data-produto] #chamadaTopo,body[data-produto] .pp-seguro-zap{display:none!important}';
    document.head.appendChild(css);
    [].forEach.call(document.querySelectorAll('a.zap.btn'), function (a) {
      if (/Comprar pelo WhatsApp/i.test(a.textContent)) a.style.setProperty('display', 'none', 'important');
    });

    var comp = document.querySelector('.pp-comp'), zap = document.getElementById('ppZap'), preco = document.getElementById('ppPreco');
    if (!comp || !zap || !preco) return;
    var itens = [].slice.call(comp.querySelectorAll('.pp-item'), 0, 3).map(function (el) {
      var sp = el.querySelector('a span'), img = el.querySelector('img'), add = el.querySelector('.pp-add');
      if (!sp || !img || !add || add.disabled) return null;
      var b = sp.querySelector('b'), txt = b ? b.textContent : '';
      return { img: img.src, nome: sp.firstChild.textContent.trim(), preco: num(txt), desde: /partir/i.test(txt), add: add };
    }).filter(function (i) { return i && i.preco; });
    if (!itens.length) return;

    var box = document.createElement('div'); box.id = 'leveJunto';
    box.style.cssText = 'margin:1rem 0;padding:.75rem .9rem;border:1px solid #e5e7eb;border-radius:1rem;background:#fff';
    box.innerHTML = '<p style="font-weight:700;margin-bottom:.25rem">Leve junto</p>' + itens.map(function (it, i) {
      return '<label style="display:flex;align-items:center;gap:.6rem;padding:.35rem 0;font-size:.875rem"><input type="checkbox" value="' + i + '" style="width:1.15rem;height:1.15rem;accent-color:#128c4b"><img src="' + it.img + '" alt="" width="40" height="40" style="width:40px;height:40px;object-fit:contain"><span style="flex:1">' + it.nome + '</span><b style="white-space:nowrap">' + (it.desde ? '<small style="font-weight:400">a partir de </small>' : '') + brl(it.preco) + '</b></label>';
    }).join('') + '<p hidden style="font-size:.875rem;margin:.4rem 0 0;text-align:right"></p><button type="button" hidden></button>';
    zap.parentElement.after(box);
    var linha = box.querySelector('p[hidden]'), botao = box.querySelector('button');
    botao.style.cssText = cheio;
    [].forEach.call(document.querySelectorAll('p,div,span'), function (el) {
      if (!el.children.length && /^Atendimento Especializado via WhatsApp$/i.test(el.textContent.trim())) el.style.display = 'none';
    });

    function marcados() { return [].map.call(box.querySelectorAll('input:checked'), function (c) { return itens[c.value]; }); }
    function atualizar() {
      var sel = marcados(), pc = document.getElementById('ppCarrinho'), fora = !!(pc && pc.disabled);
      linha.hidden = botao.hidden = !sel.length;
      botao.style.display = sel.length ? 'block' : 'none';
      botao.disabled = false; botao.textContent = 'Adicionar ao carrinho';
      var total = sel.reduce(function (s, i) { return s + i.preco; }, fora ? 0 : num(preco.textContent));
      var desde = sel.some(function (i) { return i.desde; }) || (!fora && /partir/i.test(preco.textContent));
      linha.innerHTML = (fora ? 'Total dos itens ' : 'Total ') + (desde ? 'a partir de ' : '') + '<b>' + brl(total) + '</b>';
    }
    atualizar();
    box.addEventListener('change', atualizar);
    new MutationObserver(atualizar).observe(preco, { childList: true, characterData: true, subtree: true });

    botao.addEventListener('click', function () {
      var principal = document.getElementById('ppCarrinho'), no = [];
      try { no = JSON.parse(localStorage.getItem('mar6-car')) || []; } catch (e) {}
      var sel = marcados();
      botao.disabled = true; botao.textContent = 'Adicionado ✓';
      // o produto da página entra só se ainda não estiver no carrinho
      if (principal && !principal.disabled && !no.some(function (i) { return i.s === principal.getAttribute('data-comprar'); })) principal.click();
      sel.forEach(function (i) { i.add.click(); });
    });

    // o "Avise-me / tirar dúvida" do produto também leva os itens marcados
    var original = null;
    box.addEventListener('change', function () {
      var sel = marcados();
      if (original === null) original = zap.getAttribute('href');
      if (!sel.length) { zap.setAttribute('href', original); return; }
      var u = new URL(original, location.href);
      u.searchParams.set('text', (u.searchParams.get('text') || '') + ' Quero levar junto: ' + sel.map(function (x) { return x.nome; }).join(', ') + '.');
      zap.setAttribute('href', u.toString());
    });
  }

  function carrinho() {
    var f = document.getElementById('finalizar'), c = document.getElementById('copiar'), g = document.getElementById('gaveta');
    if (!f || !c || !g) return;
    var svg = function (d) { return '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#18181b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>'; };
    var z = document.querySelector('.nf-zap svg'), zi = '';
    if (z) { var k = z.cloneNode(true); k.style.cssText = 'width:1.35rem;height:1.35rem;color:#fff;fill:#fff'; zi = k.outerHTML; }
    var linha = document.createElement('div');
    linha.style.cssText = 'display:flex;justify-content:center;align-items:flex-start;gap:1rem';
    function item(el, icone, nome, verde) {
      el.removeAttribute('class');
      el.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:.2rem;width:5.5rem;padding:0;border:0;background:none;cursor:pointer;font-size:.625rem;font-weight:700;line-height:1.2;text-align:center;color:inherit;text-decoration:none';
      el.innerHTML = '<span style="display:flex;align-items:center;justify-content:center;width:' + (verde ? '3rem' : '2.4rem') + ';height:2.4rem;border-radius:.75rem;box-shadow:0 2px 9px rgba(0,0,0,.15);background:' + (verde ? '#128c4b' : '#fff') + '">' + icone + '</span><span>' + nome + '</span>';
      linha.appendChild(el);
    }
    var v = document.createElement('button'); v.type = 'button';
    var s = document.createElement('button'); s.type = 'button';
    f.before(linha);
    item(v, svg('<path d="M15 18l-6-6 6-6"/>'), 'Comprar mais');
    item(f, zi, 'Fechar no WhatsApp', true);
    item(s, svg('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>'), 'Compartilhar');
    c.style.display = 'none';
    var rodape = document.getElementById('rodapeCar');
    if (rodape) { rodape.style.padding = '.6rem 1rem'; var p = rodape.querySelector('p'); if (p) p.style.marginBottom = '.4rem'; }
    v.onclick = function () { g.querySelector('[data-fechar]').click(); };
    s.onclick = function () {
      var t = document.getElementById('texto').value;
      if (navigator.share) navigator.share({ title: 'Meu pedido', text: t }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { s.lastElementChild.textContent = 'Copiado ✓'; });
    };
  }

  function iniciar() { leveJunto(); carrinho(); }
  if (document.readyState === 'complete') iniciar();
  else document.addEventListener('DOMContentLoaded', iniciar);
})();

// Celular: "Consultar medida e frete" leva o produto, o nome, a cidade e o estado do cliente
(function () {
  if (!matchMedia('(max-width: 767px)').matches) return;
  var dlg = null, produto = null;

  function preparar() {
    var z = document.querySelector('#navFlut .nf-zap');
    if (!z) return;
    if (document.body.getAttribute('data-produto')) {
      z.dataset.form = '1'; z.setAttribute('href', '#consultar'); z.removeAttribute('target');
    } else if (window.ZapContexto) {
      z.setAttribute('href', window.ZapContexto.link()); // a mensagem já fica no botão, antes do toque
    }
  }

  function dados(botao) {
    var modal = botao.closest('#modal'), h, url;
    if (modal) {
      h = modal.querySelector('h1, h2');
      var l = modal.querySelector('a[href*="produtos/"]');
      url = l ? new URL(l.getAttribute('href'), location.href).href : location.href;
    } else {
      h = document.querySelector('h1');
      var c = document.querySelector('link[rel="canonical"]');
      url = c ? c.href : location.href.split('#')[0];
    }
    var junto = modal ? [] : [].map.call(document.querySelectorAll('#leveJunto input:checked'), function (i) { return i.parentElement.querySelector('span').textContent; });
    // ficha da opção escolhida: a mesma do botão de compra
    var raiz = modal || document;
    var comprar = raiz.querySelector('[data-usa-qtd][data-comprar]'), sku = comprar ? comprar.getAttribute('data-comprar') : '';
    var qtdEl = raiz.querySelector(modal ? '#mQtd' : '#ppQtd'), qtd = qtdEl ? +qtdEl.value || 1 : 1;
    var v = null;
    try { P.some(function (p) { return (p.v || []).some(function (x) { if (x.s === sku) { v = x; return true; } return false; }); }); } catch (x) {}
    var ficha = v ? Object.keys(v.a || {}).map(function (k) { return k + ': ' + v.a[k]; }) : [];
    var visivel = raiz.querySelector('#ppPreco');
    var unit = v && v.p ? v.p : visivel ? parseFloat(visivel.textContent.replace(/[^\d,]/g, '').replace(',', '.')) : 0;
    var valor = unit ? (unit * qtd).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '';
    return { nome: h ? h.textContent.trim() : document.title, url: url, junto: junto, ficha: ficha, sku: sku, qtd: qtd, valor: valor,
      falta: !!(comprar && comprar.disabled) };
  }

  function campo(n) { return dlg.querySelector('[name=' + n + ']'); }
  function faltando() { return ['nome', 'cidade'].map(campo).filter(function (c) { return !c.value.trim(); })[0]; }

  function retira() { var r = dlg.querySelector('[name=receber]:checked'); return !!r && r.value === 'retirada'; }

  function mensagem() {
    var n = campo('nome').value.trim(), c = campo('cidade').value.trim(), uf = campo('estado').value;
    return ['Olá! Quero consultar medida e frete.', '',
      '*Produto:* ' + produto.nome].concat(produto.ficha,
      produto.sku ? ['Código: ' + produto.sku] : [],
      ['Quantidade: ' + produto.qtd],
      produto.falta ? ['Disponibilidade: consultar'] : [],
      ['Link: ' + produto.url],
      produto.junto.length ? ['Levar junto: ' + produto.junto.join(', ')] : [],
      ['', '*Entrega:* ' + (retira() ? 'Frete por conta do cliente (retira na loja)' : 'Frete pela loja (consultar valor)'), '*Cliente:* ' + n, '*Cidade:* ' + c + ' - ' + uf],
      produto.valor ? ['', '*Valor:* ' + produto.valor + (retira() ? '' : ' (sem frete)')] : []).join('\n');
  }

  function enviar() { dlg.querySelector('a').href = 'https://wa.me/5531972592933?text=' + encodeURIComponent(mensagem()); }

  function cria() {
    var css = 'width:100%;margin-top:.25rem;border:1px solid #d4d4d8;border-radius:.6rem;padding:.6rem .75rem;font-size:1rem';
    var rotulo = 'display:block;margin-top:.7rem;font-size:.8125rem;font-weight:700';
    dlg = document.createElement('dialog'); dlg.id = 'consultaDlg'; dlg.setAttribute('aria-label', 'Consultar medida e frete');
    dlg.style.cssText = 'width:calc(100% - 24px);max-width:26rem;border:0;border-radius:1.1rem;padding:1rem;margin:auto auto 12px;max-height:calc(100dvh - 24px);overflow:auto;box-shadow:0 10px 40px rgba(0,0,0,.3)';
    dlg.innerHTML = '<form novalidate><div style="display:flex;justify-content:space-between;align-items:center"><b>Consultar medida e frete</b><button type="button" aria-label="Fechar" style="border:0;background:none;font-size:1.2rem;padding:0 .25rem">✕</button></div>' +
      '<p data-produto-nome style="font-size:.8125rem;color:#52525b;margin-top:.2rem"></p>' +
      '<fieldset style="border:0;padding:0;margin-top:.7rem"><legend style="font-size:.8125rem;font-weight:700">Como quer receber?</legend>' +
      [['entrega', 'Frete pela loja', 'A loja entrega e informa o valor'], ['retirada', 'Frete por minha conta', 'Busco ou mando buscar: R. Júlio Mesquita, 193 - Tirol, BH']].map(function (o, i) {
        return '<label style="display:flex;gap:.55rem;align-items:center;margin-top:.35rem;border:1px solid #d4d4d8;border-radius:.6rem;padding:.45rem .7rem;font-size:.8125rem"><input type="radio" name="receber" value="' + o[0] + '"' + (i ? '' : ' checked') + ' style="accent-color:#128c4b"><span><b>' + o[1] + '</b><br><span style="font-size:.75rem;color:#52525b">' + o[2] + '</span></span></label>';
      }).join('') + '</fieldset>' +
      '<label style="' + rotulo + '">Seu nome<input name="nome" autocomplete="name" style="' + css + '"></label>' +
      '<label style="' + rotulo + '">Cidade<input name="cidade" autocomplete="address-level2" style="' + css + '"></label>' +
      '<label style="' + rotulo + '">Estado<select name="estado" style="' + css + ';background:#fff">' + 'MG AC AL AM AP BA CE DF ES GO MA MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO'.split(' ').map(function (u) { return '<option>' + u + '</option>'; }).join('') + '</select></label>' +
      '<p data-aviso hidden style="color:#b91c1c;font-size:.8125rem;margin-top:.4rem">Preencha o nome e a cidade.</p>' +
      '<a target="_blank" rel="noopener" style="display:block;text-align:center;margin-top:.9rem;background:#128c4b;color:#fff;font-weight:700;padding:.75rem;border-radius:999px;text-decoration:none">Enviar no WhatsApp</a></form>';
    document.body.appendChild(dlg);
    var a = dlg.querySelector('a'), f = dlg.querySelector('form');
    dlg.querySelector('button').onclick = function () { dlg.close(); };
    f.addEventListener('change', enviar);
    f.addEventListener('input', function () { dlg.querySelector('[data-aviso]').hidden = true; enviar(); });
    f.addEventListener('submit', function (e) { e.preventDefault(); a.click(); });
    a.addEventListener('click', function () {
      try { localStorage.setItem('mrl-cliente', JSON.stringify(['nome', 'cidade', 'estado'].map(function (n) { return campo(n).value.trim(); }))); } catch (x) {}
      setTimeout(function () { dlg.close(); }, 100);
    });
  }

  // registrado na janela antes da medição: sem preencher, o WhatsApp não abre
  window.addEventListener('click', function (e) {
    var outro = e.target.closest && e.target.closest('.pp-duvida, .pp-seguro-zap');
    if (outro) { e.preventDefault(); e.stopImmediatePropagation(); abrir(outro); return; }
    var t = e.target.closest && e.target.closest('#consultaDlg a');
    if (!t) return;
    enviar(); // monta a mensagem com o que está nos campos agora (inclusive preenchimento automático)
    var vazio = faltando();
    if (vazio) {
      e.preventDefault(); e.stopImmediatePropagation();
      dlg.querySelector('[data-aviso]').hidden = false; vazio.focus();
    }
  }, true);

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#navFlut .nf-zap[data-form], #modal #czJanela>a.nf-zap');
    if (!b) return;
    e.preventDefault(); e.stopPropagation(); // senão o site trata o "#consultar" como link e troca de página
    abrir(b);
  }, true);

  function abrir(b) {
    if (!dlg) cria();
    produto = dados(b);
    dlg.querySelector('[data-produto-nome]').textContent = produto.nome;
    try {
      var g = JSON.parse(localStorage.getItem('mrl-cliente'));
      if (g && g.length === 3 && /^[A-Z]{2}$/.test(g[2])) ['nome', 'cidade', 'estado'].forEach(function (n, i) { campo(n).value = g[i]; });
    } catch (x) {}
    dlg.querySelector('[data-aviso]').hidden = true;
    enviar();
    dlg.showModal();
  }

  if (document.readyState === 'complete') preparar();
  else { document.addEventListener('DOMContentLoaded', preparar); window.addEventListener('load', preparar); }
  setTimeout(preparar, 1500);
})();
