/* Catálogo: busca por nome ou medida, filtro de preço e botão "ver todos" */
(() => {
  const lista = document.querySelector('.ct-lista'); if (!lista) return;
  document.documentElement.classList.add('js-ct');
  const q = document.getElementById('ctQ'), max = document.getElementById('ctMax'), aviso = document.getElementById('ctAviso');
  const n = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/(\d)\s*[x×]\s*(\d)/g, '$1x$2');
  const secs = [...lista.querySelectorAll('.ct-sec')].map(s => ({ s, b: s.querySelector('.ct-mais'), li: [...s.querySelectorAll('li')].map(l => [l, n(l.textContent + ' ' + l.dataset.m), +l.dataset.p]) }));
  function filtrar() {
    const termos = n(q.value).split(/\s+/).filter(t => t.length > 1 || /\d/.test(t)), teto = +max.value || Infinity, ativo = termos.length > 0 || teto < Infinity;
    let total = 0;
    secs.forEach(({ s, b, li }) => {
      let c = 0;
      li.forEach(([l, t, p]) => { const ok = termos.every(x => t.includes(x)) && (teto === Infinity || (p > 0 && p <= teto)); l.hidden = !ok; if (ok) c++; });
      s.hidden = !c; s.classList.toggle('aberta', ativo || b?.getAttribute('aria-expanded') === 'true'); if (b) b.hidden = ativo; total += c;
    });
    aviso.hidden = !ativo;
    aviso.textContent = total ? `${total} ${total === 1 ? 'produto encontrado' : 'produtos encontrados'}` : 'Nenhum produto com esse filtro. Chame a loja no WhatsApp que a equipe procura para você.';
  }
  q.addEventListener('input', filtrar); max.addEventListener('change', filtrar);
  document.getElementById('ctFiltro').addEventListener('submit', ev => { ev.preventDefault(); filtrar(); });
  secs.forEach(({ s, b, li }) => b && b.addEventListener('click', () => {
    const abrir = b.getAttribute('aria-expanded') !== 'true';
    b.setAttribute('aria-expanded', abrir); s.classList.toggle('aberta', abrir);
    b.textContent = abrir ? 'Mostrar menos' : `Ver os ${li.length} modelos`;
    if (!abrir) s.scrollIntoView();
  }));
})();
