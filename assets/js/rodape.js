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
