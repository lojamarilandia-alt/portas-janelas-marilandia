/*! convite-zap.js v4 — botões de WhatsApp nas páginas de produto e nas janelas de produto.
 * Sem aviso automático (retirado em 26/12/2026 a pedido do dono). Não guarda dados pessoais. */
(function () {
  'use strict';
  var ehProduto = /\/produtos\//.test(location.pathname);
  var st = document.createElement('style');
  st.textContent =
    '#cz-barra{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:40;display:none;align-items:center;gap:.5rem;pointer-events:none;transform:translateY(160%);transition:transform .25s}' +
    '#cz-barra.cz-on{transform:none}' +
    '#cz-barra .cz-zap{display:flex;align-items:center;justify-content:center;min-height:3rem;border-radius:.6rem;background:#15803d;color:#fff;font-weight:700;text-decoration:none}' +
    '#cz-barra .cz-zap{flex:1;height:3rem;border-radius:999px;background:#16a34a;font-size:.95rem;pointer-events:auto;box-shadow:0 8px 22px rgba(0,0,0,.28)}' +
    '#cz-barra .cz-comp{flex:none;width:3rem;height:3rem;border-radius:999px;border:0;background:#fff;color:#18181b;display:flex;align-items:center;justify-content:center;cursor:pointer;pointer-events:auto;box-shadow:0 8px 22px rgba(0,0,0,.28)}' +
    '#cz-janela{position:fixed;left:0;right:0;bottom:0;z-index:60;display:flex;gap:.5rem;padding:.5rem .75rem calc(.5rem + env(safe-area-inset-bottom));background:#fff;box-shadow:0 -4px 14px rgba(0,0,0,.15)}' +
    '#cz-janela .cz-zap{flex:1;display:flex;align-items:center;justify-content:center;min-height:3rem;border-radius:.6rem;background:#15803d;color:#fff;font-weight:700;text-decoration:none}' +
    '@media(min-width:768px){#cz-barra{display:none!important}}';
  document.head.appendChild(st);

  // Janela de produto (home e categorias): mostra os botões por 20 s, sem aviso por cima.
  window.czAbrir = function () {
    window.czJanelaVisivel = false;
    var mostra = function (on) {
      window.czJanelaVisivel = on;
      var j = document.getElementById('czJanela');
      if (j) j.style.transform = on ? 'none' : 'translateY(160%)';
    };
    setTimeout(function () { mostra(true); }, 20000);
    setTimeout(function () { mostra(false); }, 40000);
  };

  if (!ehProduto) return; // nas outras páginas, só a janela de produto acima
  var st2 = document.createElement('style');
  st2.textContent = '@media(max-width:767px){a.zap.fixed{display:none!important}}';
  document.head.appendChild(st2);

})();
