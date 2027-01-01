/* Vitrine "Mais Acessados" da página inicial. Nomes, fotos, medidas e preços vêm de dados.js.
   ACESSADOS = produtos mais clicados no Google (Search Console, out. a dez/2026), em ordem.
   Em 01/01/2027 a loja pediu preço mais baixo na home: só entram os 10 primeiros com opção de até R$ 500 (TETO).
   Para atualizar a vitrine, troque os códigos nas listas abaixo. */
(() => {
  const ACESSADOS = ["p014", "p026", "p002", "p020", "p004", "p017", "p034", "p008", "p001", "p012", "p027", "p121", "p007", "p009"];
  const TETO = 500;
  const GRUPOS = {
    madeira: { ids: ["p011", "p045", "p036", "p108", "p032"], link: "#lista-m0", ver: "Ver todas as portas de madeira" },
    janelas: { ids: ["p044", "p002", "p013", "p022", "p064"], link: "categorias/janelas-de-aluminio.html", ver: "Ver todas as janelas de alumínio" },
    maximar: { ids: ["p019", "p103", "p115"], link: "?busca=maxi-ar", ver: "Ver os vitrôs maxim-ar" },
    portas: { ids: ["p017", "p121", "p027", "p119", "p110"], link: "#lista-m1", ver: "Ver todas as portas de alumínio" },
    ferragens: { ids: ["p047", "p094", "p089", "p095", "p097"], link: "#lista-m4", ver: "Ver ferragens, tintas e acessórios" }
  };
  const grade = document.getElementById("dq-grade");
  if (!grade || typeof P === "undefined") return;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const reais = v => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const cm = t => t.includes(",") ? Math.round(parseFloat(t.replace(",", ".")) * 100) : Number(t);

  function medidas(p) {
    const nomes = p.v.map(v => (v.a.Tamanho || v.n).split("·")[0].trim());
    const pares = nomes.map(n => n.match(/^(\d+(?:,\d+)?)\s*[xX]\s*(\d+(?:,\d+)?)(?=\s|$)/));
    const unicos = a => [...new Set(a)];
    const curto = (a, sep) => a.slice(0, 4).join(sep) + (a.length > 4 ? ` +${a.length - 4}` : "");
    if (pares.every(Boolean)) return ["Medidas (cm)", curto(unicos(pares.map(m => `${cm(m[1])}×${cm(m[2])}`)), " · ")];
    if (nomes.every(n => n === "Padrão")) return ["Opção", "modelo único"];
    if (nomes.every(n => /^\d+\s*cm$/i.test(n))) return ["Largura", unicos(nomes.map(n => parseInt(n, 10))).join(" · ") + " cm"];
    return ["Opções", curto(unicos(nomes.map(n => n.replace(/(\d)\s*(cm|ml|L)\b/g, "$1 $2"))), " · ")];
  }

  /* cidade detectada pelo geo.js (só as atendidas); sem ela, o selo continua "BH" */
  function destino() {
    const c = document.documentElement.getAttribute("data-geo-local");
    if (document.documentElement.getAttribute("data-geo-envio") === "1") return "Envio para " + esc(c);
    if (c === "brasil") return "Envio para todo o Brasil";
    return "Entrega rápida " + (c && c !== "brasil" ? esc(c === "Belo Horizonte" ? "BH e região" : c) : "BH e região");
  }
  new MutationObserver(() => document.querySelectorAll(".dq-cidade").forEach(e => { e.innerHTML = destino(); }))
    .observe(document.documentElement, { attributes: true, attributeFilter: ["data-geo-local"] });

  function cartao(id) {
    const p = P.find(x => x.f === id);
    if (!p) return "";
    const preco = Math.min(...p.v.map(v => v.p)), varia = p.v.some(v => v.p !== preco);
    return `<article class="dq-card cursor-pointer" data-abrir="${p.f}">
      <div class="dq-foto"><a href="${p.url}" data-modal="${p.f}" tabindex="-1"><img src="${p.k}" srcset="${p.k.replace(/-card\.webp$/, "-card-400.webp")} 400w, ${p.k} 720w" sizes="(min-width:1024px) 18vw, (min-width:768px) 30vw, 46vw" alt="${esc(p.t)}" width="720" height="720" loading="lazy" decoding="async"></a></div>
      <span class="dq-entrega"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 6h11v10H2zM13 9h4l4 4v3h-8z"/><circle cx="6" cy="17.500" r="1.800"/><circle cx="17" cy="17.500" r="1.800"/></svg><b class="dq-cidade">${destino()}</b></span>
      <h3><a href="${p.url}" data-modal="${p.f}">${esc(p.t)}</a></h3>
      <p class="bn">${esc((window.BENEFICIOS||{})[p.f]||"")}</p>
      <p class="df">${esc((window.DIFERENCIAIS||{})[p.f]||"")}</p>
      <div class="dq-base"><p class="dq-apartir">${varia ? "A partir de" : "Preço"}</p><p class="dq-preco">${reais(preco)}</p>
      <a class="btn mt-3 w-full bg-acao text-white hover:bg-grafite" href="#produto-${p.f}">Escolher Medida e Comprar</a></div></article>`;
  }

  const verTodos = document.getElementById("dq-vertodos");
  function mostrar(g) {
    const grupo = GRUPOS[g];
    grade.innerHTML = (grupo ? grupo.ids : ACESSADOS.filter(id => { const p = P.find(x => x.f === id); return p && Math.min(...p.v.map(v => v.p)) <= TETO; }).slice(0, 10)).map(id => cartao(id)).join("");
    verTodos.href = grupo ? grupo.link : "produtos/";
    verTodos.textContent = (grupo ? grupo.ver : "Ver o catálogo com preços") + " →";
    document.querySelectorAll("[data-destaque]").forEach(b => b.setAttribute("aria-pressed", b.dataset.destaque === (g || "todos")));
    const faixa = document.querySelector(".dq-chips"), ativo = faixa.querySelector('[aria-pressed="true"]');
    if (ativo) faixa.scrollLeft = ativo.offsetLeft - faixa.offsetLeft - (faixa.clientWidth - ativo.offsetWidth) / 2;
  }

  document.querySelectorAll("[data-destaque]").forEach(b => b.addEventListener("click", () => mostrar(b.dataset.destaque)));
  mostrar("todos");
  if (location.hash === "#lancamentos") document.getElementById("lancamentos").scrollIntoView();
})();
