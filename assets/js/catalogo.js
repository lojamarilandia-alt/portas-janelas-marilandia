/* Catálogo: páginas numeradas, busca por nome ou medida e filtro de preço */
(() => {
  const lista = document.querySelector('.ct-lista'); if (!lista) return;
  document.documentElement.classList.add('js-ct');
  const q = document.getElementById('ctQ'), max = document.getElementById('ctMax'), aviso = document.getElementById('ctAviso');
  const n = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/(\d)\s*[x×]\s*(\d)/g, '$1x$2');
  const secs = [...lista.querySelectorAll('.ct-sec')].map(s => ({ s, b: s.querySelector('.ct-mais'), li: [...s.querySelectorAll('li')].map(l => [l, n(l.textContent + ' ' + l.dataset.m), +l.dataset.p]) }));
  const numeros = lista.querySelector('.ct-pags'), botoes = [...numeros.querySelectorAll('a')], ultima = botoes.length - 1, caixa = lista.querySelector('.ct-minis');
  const daUrl = () => { const a = location.hash && secs.find(x => '#' + x.s.id === location.hash); return a ? +a.s.dataset.pg : Math.min(ultima, Math.max(1, parseInt(new URLSearchParams(location.search).get('pagina')) || 1)); };
  let pagina = daUrl();
  function filtrar() {
    const termos = n(q.value).split(/\s+/).filter(t => t.length > 1 || /\d/.test(t)), teto = +max.value || Infinity, ativo = termos.length > 0 || teto < Infinity;
    let total = 0; numeros.hidden = ativo;
    secs.forEach(({ s, b, li }) => {
      let c = 0;
      li.forEach(([l, t, p]) => { const ok = termos.every(x => t.includes(x)) && (teto === Infinity || (p > 0 && p <= teto)); l.hidden = !ok; if (ok) c++; });
      s.hidden = ativo ? !c : +s.dataset.pg !== pagina; s.classList.toggle('aberta', ativo); if (b) b.hidden = ativo; total += c;
    });
    caixa.hidden = ![...caixa.children].some(x => !x.hidden); aviso.hidden = !ativo;
    aviso.textContent = total ? `${total} ${total === 1 ? 'produto encontrado' : 'produtos encontrados'}` : 'Nenhum produto com esse filtro. Chame a loja no WhatsApp que a equipe procura para você.';
  }
  q.addEventListener('input', filtrar); max.addEventListener('change', filtrar);
  document.getElementById('ctFiltro').addEventListener('submit', ev => { ev.preventDefault(); filtrar(); });
  function mostrar(n) {
    pagina = n; q.value = ''; max.value = ''; filtrar();
    botoes.forEach(b => { const ir = b.dataset.num; if (ir === 'mais') { b.hidden = n === ultima; b.href = '?pagina=' + Math.min(ultima, n + 1); } else if (+ir === n) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  }
  numeros.addEventListener('click', ev => {
    const b = ev.target.closest('a'); if (!b || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
    ev.preventDefault(); const n = b.dataset.num === 'mais' ? pagina + 1 : +b.dataset.num;
    history.pushState(null, '', n === 1 ? location.pathname : '?pagina=' + n); mostrar(n); document.getElementById('catalogo').scrollIntoView();
  });
  /* atalhos do topo, do menu lateral e da tabela abrem a página certa */
  document.querySelector('main').addEventListener('click', ev => {
    const a = ev.target.closest('a[href^="#"]'), x = a && secs.find(y => '#' + y.s.id === a.getAttribute('href')); if (!x) return;
    ev.preventDefault(); history.pushState(null, '', location.pathname + '#' + x.s.id); mostrar(+x.s.dataset.pg); x.s.scrollIntoView();
  });
  addEventListener('popstate', () => mostrar(daUrl()));
  mostrar(pagina);
  if (location.hash) document.querySelector(location.hash)?.scrollIntoView?.();
})();
