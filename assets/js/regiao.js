/* Páginas regionais: filtros em pílula da vitrine por categoria de produto. */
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
    if (/porta/.test(t)) return 'madeira';
    return 'outros';
  }

  cards.forEach(function (c) {
    var h = c.querySelector('h3');
    c.setAttribute('data-cat', categoria(h ? h.textContent : ''));
  });

  function filtrar(chave) {
    cards.forEach(function (c) { c.hidden = chave !== 'todos' && c.getAttribute('data-cat') !== chave; });
    botoes.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.filtro === chave)); });
  }

  botoes.forEach(function (b) {
    var k = b.dataset.filtro;
    var tem = k === 'todos' || cards.some(function (c) { return c.getAttribute('data-cat') === k; });
    b.disabled = !tem;
    b.addEventListener('click', function () { filtrar(k); });
  });
})();
