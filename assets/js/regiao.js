/* Páginas regionais: selos nos cards e filtros em pílula da vitrine. */
(function () {
  var grade = document.getElementById('rgGrade');
  if (!grade) return;
  var botoes = document.querySelectorAll('.rg-filtros button');
  var cards = Array.prototype.slice.call(grade.querySelectorAll('article'));

  function classificar() {
    var novos = (window.CONFIG && CONFIG.lancamentos) || [];
    var lista = (typeof P !== 'undefined' && P) || [];
    cards.forEach(function (c, i) {
      var el = c.querySelector('[data-bn]');
      var id = el ? el.getAttribute('data-bn') : '';
      var prod = lista.filter(function (x) { return x.f === id; })[0];
      var tags = [];
      if (i < 4) tags.push('mais');
      if (novos.indexOf(id) > -1) tags.push('novidades');
      if (prod && prod.v && prod.v.some(function (v) { return v.o > v.p; })) tags.push('promocoes');
      c.setAttribute('data-tags', tags.join(' '));
      var selo = c.querySelector('.rg-selo');
      if (!selo) {
        var area = c.querySelector('.relative');
        if (area) { selo = document.createElement('span'); selo.className = 'rg-selo'; area.appendChild(selo); }
      }
      if (selo) {
        selo.textContent = tags.indexOf('promocoes') > -1 ? '% Oferta' : tags.indexOf('novidades') > -1 ? '✦ Novo' : tags.indexOf('mais') > -1 ? '★ Mais buscado' : '';
        selo.hidden = !selo.textContent;
      }
    });
  }

  function filtrar(chave) {
    cards.forEach(function (c) {
      c.hidden = chave !== 'todos' && (c.getAttribute('data-tags') || '').split(' ').indexOf(chave) < 0;
    });
    botoes.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.filtro === chave)); });
  }

  botoes.forEach(function (b) {
    b.addEventListener('click', function () {
      var chave = b.dataset.filtro;
      filtrar(chave);
    });
  });

  function desativarVazios() {
    botoes.forEach(function (b) {
      var k = b.dataset.filtro;
      var tem = k === 'todos' || cards.some(function (c) { return (c.getAttribute('data-tags') || '').split(' ').indexOf(k) > -1; });
      b.disabled = !tem;
      b.style.opacity = tem ? '' : '.4';
      b.style.cursor = tem ? '' : 'not-allowed';
    });
  }

  classificar();
  desativarVazios();
  window.addEventListener('load', function () { classificar(); desativarVazios(); });
})();
