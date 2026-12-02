/* Estrelas nos cards da página inicial e das categorias: somente avaliações reais aprovadas pela loja. */
(function () {
  'use strict';
  var api = window.MRL_API;
  if (!api || !api.pronto) return;
  var notas = {};

  function buscar(inicio) {
    return api.pedir('/rest/v1/envios?select=pagina,nota&tipo=eq.avaliacao&status=eq.aprovado&order=criado_em.desc&limit=1000&offset=' + inicio)
      .then(function (r) {
        r.forEach(function (i) {
          if (!(i.nota >= 1 && i.nota <= 5)) return;
          var id = String(i.pagina).replace('produto:', '');
          var n = notas[id] || (notas[id] = { soma: 0, total: 0 });
          n.soma += i.nota; n.total++;
        });
        if (r.length === 1000) return buscar(inicio + 1000);
      });
  }
  function span(classe, texto) {
    var s = document.createElement('span');
    s.className = classe;
    if (texto) s.textContent = texto;
    return s;
  }
  function pintar() {
    document.querySelectorAll('article h3 > a[data-modal]').forEach(function (a) {
      var h3 = a.parentNode, n = notas[a.getAttribute('data-modal')];
      if (!n || (h3.nextElementSibling && h3.nextElementSibling.classList.contains('av-card'))) return;
      var media = Math.round(n.soma / n.total * 10) / 10, frase = media.toFixed(1).replace('.', ',');
      var caixa = span('av-card'), estrelas = span('av-estrelas'), cheias = span('av-cheias', '★★★★★');
      caixa.setAttribute('role', 'img');
      caixa.setAttribute('aria-label', 'Nota ' + frase + ' de 5, ' + n.total + (n.total > 1 ? ' avaliações' : ' avaliação'));
      cheias.style.width = (media / 5 * 100) + '%';
      estrelas.append(cheias);
      caixa.append(estrelas, span('', frase + ' (' + n.total + ')'));
      h3.insertAdjacentElement('afterend', caixa);
    });
  }
  buscar(0).then(function () {
    if (!Object.keys(notas).length) return;
    pintar();
    /* a vitrine é redesenhada ao filtrar ou pesquisar */
    var agendado = false;
    var obs = new MutationObserver(function () {
      if (agendado) return;
      agendado = true;
      (window.requestIdleCallback || function (f) { setTimeout(f, 60); })(function () {
        agendado = false;
        pintar();
        obs.takeRecords(); /* ignora as mudanças feitas pela própria pintura */
      });
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }).catch(function () { /* sem estrelas se o banco não responder */ });
})();
