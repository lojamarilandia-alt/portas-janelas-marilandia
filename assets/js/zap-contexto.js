/*! zap-contexto.js — mensagem do WhatsApp conforme a página e a localização (geo.js).
 * Atualiza o botão flutuante, os botões ".zap" do rodapé e a chamada do topo.
 * Sem dependências. Carregue com <script src="…/zap-contexto.js" defer></script> depois do loja.js. */
(function () {
  'use strict';
  var NUMERO = '5531972592933';
  var DOMINIO = 'portasejanelasmarilandia.com.br';

  function texto(el) { return el ? String(el.textContent || '').replace(/\s+/g, ' ').trim() : ''; }

  function tituloPagina() {
    var h = document.querySelector('h1');
    if (!h) return '';
    var c = h.cloneNode(true);
    var extras = c.querySelectorAll('span.pp-local, [data-geo]');
    for (var i = 0; i < extras.length; i++) {
      if (extras[i].classList.contains('pp-local')) extras[i].remove();
    }
    return texto(c);
  }

  function nomeProduto() {
    var id = document.body && document.body.getAttribute('data-produto');
    try {
      if (id && typeof P !== 'undefined') {
        for (var i = 0; i < P.length; i++) if (P[i].f === id) return P[i].t;
      }
    } catch (e) {}
    return tituloPagina();
  }

  function nomeCidade() {
    var m = tituloPagina().match(/\b(?:em|no|na)\s+([^:]+?)\s*(?::|$)/i);
    return m ? m[1].trim() : '';
  }

  function tipoPagina() {
    var p = location.pathname.replace(/index\.html$/, '');
    if (/^\/produtos\/[^\/]+(\.html|\/)$/.test(p) && document.body.getAttribute('data-produto')) return 'produto';
    if (/^\/portas-e-janelas-[a-z0-9-]+\/?$/.test(p)) return 'cidade';
    if (/^\/blog\/[^\/]+\/?$/.test(p) || /^\/guias\/[^\/]+\.html$/.test(p)) return 'artigo';
    return 'geral';
  }

  function local() {
    var v = document.documentElement.getAttribute('data-geo-local') || '';
    // só cidade confirmada pela pessoa; a do IP pode estar errada
    if (document.documentElement.getAttribute('data-geo-certo') !== '1') return '';
    return v && v !== 'brasil' ? v : '';
  }

  function mensagem() {
    var tipo = tipoPagina(), sou = local() ? ' Sou ' + (document.documentElement.getAttribute('data-geo-de') || 'de ' + local()) + '.' : '', t;
    if (tipo === 'produto') {
      var n = nomeProduto();
      if (n) return 'Olá! Vi o produto ' + n + ' no site e gostaria de confirmar medidas/orçamento.' + sou;
    } else if (tipo === 'cidade') {
      var c = nomeCidade();
      if (c) return 'Olá! Vi a página de ' + c + ' no site e gostaria de um orçamento de portas/janelas.';
    } else if (tipo === 'artigo') {
      t = tituloPagina();
      if (t) return "Olá! Estava lendo o guia '" + t + "' no site e gostaria de tirar uma dúvida/pedir orçamento.";
    }
    return 'Olá! Vim pelo site (' + DOMINIO + ') e gostaria de pedir um orçamento.' + sou;
  }

  function link() { return 'https://wa.me/' + NUMERO + '?text=' + encodeURIComponent(mensagem()); }

  function aplicar() {
    var url = link();
    var alvos = document.querySelectorAll('.zap, #chamadaTopo');
    for (var i = 0; i < alvos.length; i++) {
      if (alvos[i].closest && alvos[i].closest('#modal, #carrinho')) continue;
      if (alvos[i].getAttribute('href') !== url) alvos[i].setAttribute('href', url);
    }
  }

  function iniciar() {
    aplicar();
    // geo.js grava data-geo-local quando detecta a localização
    if (typeof MutationObserver === 'function') {
      new MutationObserver(aplicar).observe(document.documentElement, { attributes: true, attributeFilter: ['data-geo-local', 'data-geo-certo'] });
      // se outro script reescrever o href dos botões, volta para a mensagem contextual
      new MutationObserver(aplicar).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['href'] });
    }
    window.addEventListener('load', aplicar);
    setTimeout(aplicar, 800);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
  window.ZapContexto = { mensagem: mensagem, link: link, aplicar: aplicar };
})();
