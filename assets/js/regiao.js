/* Páginas regionais: vitrine com 4 cards e filtros em pílula por categoria. */
(function () {
  var grade = document.getElementById('rgGrade');
  if (!grade) return;
  var botoes = Array.prototype.slice.call(document.querySelectorAll('.rg-filtros button'));
  var cards = Array.prototype.slice.call(grade.querySelectorAll('article'));

  function categoria(titulo) {
    var t = (titulo || '').toLowerCase();
    if (/pivotante/.test(t)) return 'pivotantes';
    if (/janela|basculante|vitr/.test(t)) return 'janelas';
    if (/kit|pronta/.test(t)) return 'kits';
    if (/porta/.test(t) && /madeira|angelim|tauari|mogno|eucalipto|prancheta/.test(t) && !/alumínio amadeirada/.test(t)) return 'madeira';
    return 'outros';
  }

  cards.forEach(function (c) {
    var h = c.querySelector('h3');
    c.setAttribute('data-cat', categoria(h ? h.textContent : ''));
  });

  function escolher(chave) {
    if (chave !== 'todos') {
      return cards.filter(function (c) { return c.getAttribute('data-cat') === chave; }).slice(0, 4);
    }
    var lista = [];
    ['madeira', 'pivotantes', 'janelas', 'kits'].forEach(function (k) {
      var c = cards.filter(function (x) { return x.getAttribute('data-cat') === k; })[0];
      if (c) lista.push(c);
    });
    cards.forEach(function (c) { if (lista.length < 4 && lista.indexOf(c) < 0) lista.push(c); });
    return lista.slice(0, 4);
  }

  function filtrar(chave) {
    var mostrar = escolher(chave);
    cards.forEach(function (c) { c.hidden = mostrar.indexOf(c) < 0; });
    /* mantém a ordem do catálogo dentro dos 4 exibidos */
    botoes.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.filtro === chave)); });
  }

  botoes.forEach(function (b) {
    var k = b.dataset.filtro;
    var tem = k === 'todos' || cards.some(function (c) { return c.getAttribute('data-cat') === k; });
    b.disabled = !tem;
    b.addEventListener('click', function () { filtrar(k); });
  });

  filtrar('todos');
})();
