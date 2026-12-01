/* Vitrine "Destaques da Loja" da página inicial. Nomes, fotos, medidas e preços vêm de dados.js.
   Para trocar um produto, mude o código na lista abaixo (os 2 primeiros de cada grupo aparecem em "Todos"). */
(() => {
  const GRUPOS = {
    madeira: { ids: ["p107", "p104", "p106", "p032", "p056"], link: "#lista-m0", ver: "Ver todas as portas de madeira" },
    janelas: { ids: ["p044", "p033", "p013", "p022", "p064"], link: "categorias/janelas-de-aluminio.html", ver: "Ver todas as janelas de alumínio" },
    maximar: { ids: ["p019", "p102", "p103", "p101"], link: "?busca=maxi-ar", ver: "Ver os vitrôs maxim-ar" },
    portas: { ids: ["p039", "p111", "p093", "p110", "p049"], link: "#lista-m1", ver: "Ver todas as portas de alumínio" },
    ferragens: { ids: ["p047", "p094", "p089", "p095", "p096"], link: "#lista-m4", ver: "Ver ferragens, tintas e acessórios" }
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

  function cartao(id) {
    const p = P.find(x => x.f === id);
    if (!p) return "";
    const preco = Math.min(...p.v.map(v => v.p)), varia = p.v.some(v => v.p !== preco), [rotulo, lista] = medidas(p);
    const msg = `Olá! Quero comprar ou fazer um orçamento: ${p.t}. Preço no site: ${varia ? "a partir de " : ""}${reais(preco)}. Pode confirmar medida, disponibilidade e frete?`;
    return `<article class="dq-card">
      <div class="dq-foto"><span class="dq-selo">★ Destaque</span><a href="${p.url}" data-modal="${p.f}" tabindex="-1"><img src="${p.k}" alt="${esc(p.t)}" width="720" height="720" loading="lazy" decoding="async"></a>${p.il ? '<span class="dq-ilus">Foto ilustrativa</span>' : ""}</div>
      <h3><a href="${p.url}" data-modal="${p.f}">${esc(p.t)}</a></h3>
      <p class="dq-med"><b>${rotulo}:</b> ${esc(lista)}</p>
      <div class="dq-base"><p class="dq-apartir">${varia ? "A partir de" : "Preço"}</p><p class="dq-preco">${reais(preco)}</p>
      <a class="dq-zap" href="https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener" aria-label="Comprar ou orçar pelo WhatsApp: ${esc(p.t)}">Comprar no WhatsApp</a>
      <a class="dq-ver" href="${p.url}" data-modal="${p.f}">Ver medidas e detalhes</a></div></article>`;
  }

  const verTodos = document.getElementById("dq-vertodos");
  function mostrar(g) {
    const grupo = GRUPOS[g];
    grade.innerHTML = (grupo ? grupo.ids : Object.values(GRUPOS).flatMap(x => x.ids.slice(0, 2))).map(cartao).join("");
    verTodos.href = grupo ? grupo.link : "#lista-todos";
    verTodos.textContent = (grupo ? grupo.ver : "Ver todos os produtos") + " →";
    document.querySelectorAll("[data-destaque]").forEach(b => b.setAttribute("aria-pressed", b.dataset.destaque === (g || "todos")));
    const faixa = document.querySelector(".dq-chips"), ativo = faixa.querySelector('[aria-pressed="true"]');
    if (ativo) faixa.scrollLeft = ativo.offsetLeft - faixa.offsetLeft - (faixa.clientWidth - ativo.offsetWidth) / 2;
  }

  document.querySelectorAll("[data-destaque]").forEach(b => b.addEventListener("click", () => {
    mostrar(b.dataset.destaque);
    if (b.closest(".dq-rapido")) document.getElementById("lancamentos").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }));
  mostrar("todos");
  if (location.hash === "#lancamentos") document.getElementById("lancamentos").scrollIntoView();
})();
