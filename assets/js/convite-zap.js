/*! convite-zap.js v3 — convite discreto para WhatsApp.
 * Nas páginas de produto: barra fixa no celular + um aviso por visita (25 s na página ou saída com o mouse).
 * Nas janelas de produto (home e categorias): window.czAbrir() chama o aviso 25 s depois de abrir a janela.
 * Sem dependências; não guarda dados pessoais (só um marcador de sessão para não repetir). */
(function () {
  'use strict';
  var NUM = '5531972592933', CHAVE = 'mar-convite-zap';
  var ehProduto = /\/produtos\//.test(location.pathname);
  var txt = function (el) { return el.textContent.replace(/\s+/g, ' ').trim(); };
  var jaViu = function () { try { return sessionStorage.getItem(CHAVE) === '1'; } catch (e) { return false; } };
  var marcar = function () { try { sessionStorage.setItem(CHAVE, '1'); } catch (e) {} };
  function atual() {
    var m = document.querySelector('#modal[open]');
    if (m) {
      var h = m.querySelector('h1') || m.querySelector('h2');
      var a = m.querySelector('a[href*="produtos/"]');
      return { nome: h ? txt(h) : 'um produto', url: a ? new URL(a.getAttribute('href'), location.href).href : location.href };
    }
    var h1 = document.querySelector('h1');
    return { nome: h1 ? txt(h1) : 'um produto', url: location.origin + location.pathname };
  }
  function link() {
    var p = atual();
    var msg = 'Olá! Vi "' + p.nome + '" no site e quero um orçamento.\nMinha cidade: (informar)\nMedida do vão: (informar)\nLink: ' + p.url;
    return 'https://wa.me/' + NUM + '?text=' + encodeURIComponent(msg);
  }
  var st = document.createElement('style');
  st.textContent =
    '#cz-barra{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:40;display:none;align-items:center;gap:.5rem;pointer-events:none;transform:translateY(160%);transition:transform .25s}' +
    '#cz-barra.cz-on{transform:none}' +
    '#cz-barra .cz-zap,#cz-dlg .cz-ok{display:flex;align-items:center;justify-content:center;min-height:3rem;border-radius:.6rem;background:#15803d;color:#fff;font-weight:700;text-decoration:none}' +
    '#cz-barra .cz-zap{flex:1;height:3rem;border-radius:999px;background:#16a34a;font-size:.95rem;pointer-events:auto;box-shadow:0 8px 22px rgba(0,0,0,.28)}' +
    '#cz-barra .cz-comp{flex:none;width:3rem;height:3rem;border-radius:999px;border:0;background:#fff;color:#18181b;display:flex;align-items:center;justify-content:center;cursor:pointer;pointer-events:auto;box-shadow:0 8px 22px rgba(0,0,0,.28)}' +
    '#cz-janela{position:fixed;left:0;right:0;bottom:0;z-index:60;display:flex;gap:.5rem;padding:.5rem .75rem calc(.5rem + env(safe-area-inset-bottom));background:#fff;box-shadow:0 -4px 14px rgba(0,0,0,.15)}' +
    '#cz-janela .cz-zap{flex:1;display:flex;align-items:center;justify-content:center;min-height:3rem;border-radius:.6rem;background:#15803d;color:#fff;font-weight:700;text-decoration:none}' +
    '@media(min-width:768px){#cz-barra{display:none!important}}' +
    '@media(max-width:767px){#cz-barra{display:flex}body{padding-bottom:4.4rem}}' +
    '#cz-dlg{border:0;border-radius:1.25rem;padding:1.5rem 1.25rem 1rem;width:min(88vw,22rem);text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.35)}#cz-dlg::backdrop{background:rgba(0,0,0,.5)}' +
    '#cz-dlg .cz-ic{font-size:2.5rem;line-height:1}' +
    '#cz-dlg h2{font-size:1.25rem;font-weight:800;margin:.5rem 0 .6rem;color:#18181b}' +
    '#cz-dlg .cz-passos{display:flex;justify-content:center;gap:.4rem;flex-wrap:wrap;margin-bottom:.6rem}' +
    '#cz-dlg .cz-passos span{background:#f4f4f5;border-radius:999px;padding:.3rem .7rem;font-size:.85rem;font-weight:700;color:#27272a}' +
    '#cz-dlg .cz-sub{font-size:.95rem;color:#52525b;margin:.2rem 0 .6rem}' +
    '#cz-dlg .cz-tags{display:flex;justify-content:center;gap:.4rem;flex-wrap:wrap}' +
    '#cz-dlg .cz-tags span{font-size:.78rem;font-weight:700;color:#166534;background:#dcfce7;border-radius:999px;padding:.25rem .6rem}' +
    '#cz-dlg .cz-ok{display:flex;align-items:center;justify-content:center;min-height:3.25rem;margin-top:1rem;width:100%;border-radius:.75rem;background:#15803d;color:#fff;font-weight:800;font-size:1.05rem;text-decoration:none}' +
    '#cz-dlg .cz-fecha{display:block;width:100%;margin-top:.4rem;background:none;border:0;color:#71717a;font-size:.9rem;text-decoration:underline;cursor:pointer;padding:.5rem}';
  document.head.appendChild(st);

  function popup() {
    if (typeof HTMLDialogElement === 'undefined' || document.getElementById('cz-dlg')) return;
    var d = document.createElement('dialog');
    d.id = 'cz-dlg';
    d.innerHTML = '<div class="cz-ic">📏</div>' +
      '<h2>Qual a medida do seu vão?</h2>' +
      '<div class="cz-passos"><span>📐 Medida</span><span>📸 Foto</span><span>✅ Orçamento</span></div>' +
      '<p class="cz-sub">A equipe responde rápido no WhatsApp.</p>' +
      '<div class="cz-tags"><span>💳 até 10x</span><span>💵 desconto à vista</span></div>' +
      '<a class="cz-ok" target="_blank" rel="noopener" href="' + link() + '">Falar no WhatsApp</a>' +
      '<button type="button" class="cz-fecha">Agora não</button>';
    document.body.appendChild(d);
    d.querySelector('.cz-fecha').onclick = function () { d.close(); };
    d.querySelector('.cz-ok').onclick = function () { d.close(); };
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
    d.addEventListener('close', function () { d.remove(); });
    d.showModal();
  }

  // Janela de produto (home e categorias): aviso 25 s depois de abrir, uma vez por sessão.
  window.czAbrir = function () {
    window.czJanelaVisivel = false;
    var mostra = function (on) {
      window.czJanelaVisivel = on;
      var j = document.getElementById('czJanela');
      if (j) j.style.transform = on ? 'none' : 'translateY(160%)';
    };
    setTimeout(function () { mostra(true); }, 20000);
    setTimeout(function () { mostra(false); }, 40000);
    if (jaViu()) return;
    setTimeout(function () {
      if (jaViu() || !document.querySelector('#modal[open]')) return;
      marcar();
      popup();
    }, 25000);
  };

  if (!ehProduto) return; // nas outras páginas, só a janela de produto acima
  var st2 = document.createElement('style');
  st2.textContent = '@media(max-width:767px){a.zap.fixed{display:none!important}}';
  document.head.appendChild(st2);

  var barra = document.createElement('div');
  barra.id = 'cz-barra';
  barra.innerHTML = '<a class="cz-zap" target="_blank" rel="noopener">💬 Tirar dúvida no WhatsApp</a>' +
    '<button type="button" class="cz-comp" aria-label="Compartilhar esta página"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.6" y1="13.5" x2="15.4" y2="17.5"/><line x1="15.4" y1="6.5" x2="8.6" y2="10.5"/></svg></button>' +
    '<span id="cz-aviso" role="status" aria-live="polite"></span>';
  document.body.appendChild(barra);
  barra.querySelector('.cz-zap').href = link();
  barra.querySelector('.cz-comp').onclick = function () {
    var p = atual();
    if (navigator.share) { navigator.share({ title: p.nome, url: p.url }).catch(function () {}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(p.url);
  };
  var mostrar = function () { barra.classList.toggle('cz-on', window.scrollY > 150); };
  addEventListener('scroll', mostrar, { passive: true }); mostrar();

  var aberto = false;
  function abrir() {
    if (aberto || jaViu() || document.querySelector('dialog[open]')) return;
    aberto = true; marcar(); popup();
  }
  setTimeout(abrir, 25000);
  document.addEventListener('mouseout', function (e) {
    if (!e.relatedTarget && e.clientY <= 0) abrir();
  });
})();
