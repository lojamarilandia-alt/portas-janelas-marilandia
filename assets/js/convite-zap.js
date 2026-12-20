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
  st.textContent = '#cz-barra{position:fixed;left:0;right:0;bottom:0;z-index:40;display:none;padding:.5rem .75rem calc(.5rem + env(safe-area-inset-bottom));background:#fff;box-shadow:0 -4px 14px rgba(0,0,0,.15)}' +
    '#cz-barra a{display:flex;align-items:center;justify-content:center;min-height:3rem;border-radius:.6rem;background:#15803d;color:#fff;font-weight:700;text-decoration:none}' +
    '@media(max-width:767px){#cz-barra{display:block}body{padding-bottom:4.2rem}}' +
    '#cz-dlg{border:0;border-radius:1rem;padding:1.25rem;max-width:min(92vw,24rem);box-shadow:0 20px 50px rgba(0,0,0,.35)}#cz-dlg::backdrop{background:rgba(0,0,0,.45)}' +
    '#cz-dlg h2{font-size:1.15rem;font-weight:800;margin:0 0 .4rem}#cz-dlg p{font-size:.9rem;margin:.3rem 0;color:#3f3f46}' +
    '#cz-dlg .cz-ok{display:flex;align-items:center;justify-content:center;min-height:3rem;margin-top:.8rem;border-radius:.6rem;background:#15803d;color:#fff;font-weight:700;text-decoration:none}' +
    '#cz-dlg .cz-fecha{display:block;width:100%;margin-top:.5rem;background:none;border:0;color:#52525b;font-size:.85rem;text-decoration:underline;cursor:pointer;padding:.4rem}';
  document.head.appendChild(st);
  var barra = document.createElement('div');
  barra.id = 'cz-barra';
  barra.innerHTML = '<a target="_blank" rel="noopener" href="' + link() + '">💬 Pedir orçamento no WhatsApp</a>';
  document.body.appendChild(barra);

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
