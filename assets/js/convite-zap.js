/*! convite-zap.js — convite discreto para falar no WhatsApp em páginas de produto.
 * 1) Barra fixa no rodapé do celular. 2) Um aviso único por visita (25 s na página ou saída com o mouse).
 * Sem dependências; não guarda dados pessoais (só um marcador de sessão para não repetir). */
(function () {
  'use strict';
  var NUM = '5531972592933', CHAVE = 'mar-convite-zap';
  var h1 = document.querySelector('h1');
  var nome = h1 ? h1.textContent.replace(/\s+/g, ' ').trim() : 'um produto';
  var link = function (origem) {
    var url = location.origin + location.pathname;
    var msg = 'Olá! Vi "' + nome + '" no site e quero um orçamento.\nMinha cidade: (informar)\nMedida do vão: (informar)\nLink: ' + url;
    return 'https://wa.me/' + NUM + '?text=' + encodeURIComponent(msg);
  };
  var st = document.createElement('style');
  st.textContent = '#cz-barra{position:fixed;left:0;right:0;bottom:0;z-index:40;display:none;gap:.5rem;padding:.5rem .75rem calc(.5rem + env(safe-area-inset-bottom));background:#fff;box-shadow:0 -4px 14px rgba(0,0,0,.15);transform:translateY(110%);transition:transform .25s}' +
    '#cz-barra.cz-on{transform:none}' +
    '#cz-barra .cz-zap{flex:1;display:flex;align-items:center;justify-content:center;min-height:3rem;border-radius:.6rem;background:#15803d;color:#fff;font-weight:700;text-decoration:none;animation:cz-pulso 12s ease-in-out infinite}' +
    '#cz-barra .cz-comp{flex:none;width:3rem;min-height:3rem;border-radius:.6rem;border:2px solid #15803d;background:#fff;color:#15803d;display:flex;align-items:center;justify-content:center;cursor:pointer}' +
    '#cz-aviso{position:absolute;right:.75rem;bottom:calc(100% + .4rem);background:#18181b;color:#fff;font-size:.8rem;padding:.35rem .7rem;border-radius:.5rem;opacity:0;transition:opacity .2s;pointer-events:none}' +
    '@keyframes cz-pulso{0%,88%,100%{transform:scale(1)}92%{transform:scale(1.04)}96%{transform:scale(1)}}' +
    '@media(prefers-reduced-motion:reduce){#cz-barra .cz-zap{animation:none}#cz-barra{transition:none}}' +
    '@media(max-width:767px){#cz-barra{display:flex}body{padding-bottom:4.4rem}a.zap.fixed{display:none!important}}' +
    '#cz-dlg{border:0;border-radius:1rem;padding:1.25rem;max-width:min(92vw,24rem);box-shadow:0 20px 50px rgba(0,0,0,.35)}#cz-dlg::backdrop{background:rgba(0,0,0,.45)}' +
    '#cz-dlg h2{font-size:1.15rem;font-weight:800;margin:0 0 .4rem}#cz-dlg p{font-size:.9rem;margin:.3rem 0;color:#3f3f46}' +
    '#cz-dlg .cz-ok{display:flex;align-items:center;justify-content:center;min-height:3rem;margin-top:.8rem;border-radius:.6rem;background:#15803d;color:#fff;font-weight:700;text-decoration:none}' +
    '#cz-dlg .cz-fecha{display:block;width:100%;margin-top:.5rem;background:none;border:0;color:#52525b;font-size:.85rem;text-decoration:underline;cursor:pointer;padding:.4rem}';
  document.head.appendChild(st);
  var barra = document.createElement('div');
  barra.id = 'cz-barra';
  barra.innerHTML = '<a class="cz-zap" target="_blank" rel="noopener" href="' + link() + '">💬 Tirar dúvida no WhatsApp</a>' +
    '<button type="button" class="cz-comp" aria-label="Compartilhar esta página">' +
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg></button>' +
    '<span id="cz-aviso" role="status" aria-live="polite"></span>';
  document.body.appendChild(barra);
  var preco = document.getElementById('ppPreco');
  barra.querySelector('.cz-comp').onclick = function () {
    var dados = { title: nome, text: nome + (preco ? ' por ' + preco.textContent.trim() : '') + ' – Portas e Janelas Marilândia', url: location.origin + location.pathname };
    var av = document.getElementById('cz-aviso');
    var msg = function (t) { av.textContent = t; av.style.opacity = 1; setTimeout(function () { av.style.opacity = 0; }, 2200); };
    if (navigator.share) { navigator.share(dados).catch(function () {}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(dados.url).then(function () { msg('Link copiado!'); }, function () { msg(dados.url); });
    else msg(dados.url);
  };
  var mostrar = function () { barra.classList.toggle('cz-on', window.scrollY > 150); };
  addEventListener('scroll', mostrar, { passive: true }); mostrar();

  var jaViu = function () { try { return sessionStorage.getItem(CHAVE) === '1'; } catch (e) { return false; } };
  var marcar = function () { try { sessionStorage.setItem(CHAVE, '1'); } catch (e) {} };
  var aberto = false;
  function abrir() {
    if (aberto || jaViu() || typeof HTMLDialogElement === 'undefined') return;
    if (document.querySelector('dialog[open]')) return;
    aberto = true; marcar();
    var d = document.createElement('dialog');
    d.id = 'cz-dlg';
    d.innerHTML = '<h2>Quer ajuda para escolher a medida certa?</h2>' +
      '<p>Mande a medida do vão e uma foto pelo WhatsApp. A equipe confere e passa o orçamento, com prazo e frete.</p>' +
      '<p><b>Pagamento:</b> cartão em até 10x ou desconto real à vista em dinheiro.</p>' +
      '<a class="cz-ok" target="_blank" rel="noopener" href="' + link() + '">Falar no WhatsApp agora</a>' +
      '<button type="button" class="cz-fecha">Agora não</button>';
    document.body.appendChild(d);
    d.querySelector('.cz-fecha').onclick = function () { d.close(); };
    d.querySelector('.cz-ok').onclick = function () { d.close(); };
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
    d.addEventListener('close', function () { d.remove(); });
    d.showModal();
  }
  setTimeout(abrir, 25000);
  document.addEventListener('mouseout', function (e) {
    if (!e.relatedTarget && e.clientY <= 0) abrir();
  });
})();
