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
