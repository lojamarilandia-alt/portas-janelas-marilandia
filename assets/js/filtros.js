/* Barra de filtros das categorias. Usa o catálogo de dados.js; na loja é chamada por listar() (loja.js)
   e nas páginas /categorias/ esconde os cartões que já estão no HTML, sem apagar nada. */
(() => {
  const norm = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const preco = p => Math.min(...p.v.map(v => v.p));
  const reais = v => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
  const texto = p => norm([p.t, ...p.v.map(v => (v.a.Cor || "") + " " + (v.a.Grade || "") + " " + (v.a.Modelo || ""))].join(" "));
  const porta = p => /^(porta|kit porta|folha)/.test(norm(p.t));
  const esquadria = p => porta(p) || /^(janela|vitro|basculante)/.test(norm(p.t));

  function larguras(p) {
    if (!esquadria(p)) return [];
    const cm = n => { const v = parseFloat(n.replace(",", ".")); return Math.round(v < 10 ? v * 100 : v); };
    const out = [];
    p.v.forEach(v => {
      const t = String(v.a.Largura || v.a.Tamanho || v.n).toLowerCase();
      const par = t.match(/(\d+(?:,\d+)?)\s*x\s*(\d+(?:,\d+)?)/);
      if (par) out.push(porta(p) ? Math.min(cm(par[1]), cm(par[2])) : cm(par[2]));
      else if (/cm|^\d{2,3}$/.test(t)) (t.split("·").pop().match(/\d+/g) || []).forEach(n => out.push(+n));
    });
    return [...new Set(out.filter(n => n >= 30 && n <= 400))];
  }

  const tem = re => p => re.test(texto(p));
  const material = (nomes, cat) => p => cat.test(norm(p.c)) || p.m.some(m => nomes.test(norm(m)));
  const GRUPOS = [
    ["mat", "Material", [
      ["Madeira", material(/madeira|mogno|angelim|sucupira|tauari|eucalipto/, /de madeira/)],
      ["Alumínio", material(/aluminio/, /de aluminio/)],
      ["Aço", material(/^aco$|metalon/, /de aco/)],
      ["Vidro", p => p.m.includes("Vidro")]]],
    ["lar", "Medida / Largura", null],
    ["cor", "Cor / Acabamento", [
      ["Branco", tem(/\bbranc/)],
      ["Preto", tem(/\bpret|black/)],
      ["Natural / Madeira", tem(/natural|amadeirad|madeira|angelim|mogno|sucupira|tauari|eucalipto|cedro/)],
      ["Brilhante", tem(/brilhante/)]]],
    ["mod", "Tipo de Abertura / Modelo", [
      ["Giro", p => porta(p) && !/correr|pivotante|camarao/.test(texto(p))],
      ["Correr", tem(/correr/)],
      ["Pivotante", tem(/pivotante/)],
      ["Veneziana", tem(/veneziana/)],
      ["Maxim-ar", tem(/maxi/)],
      ["Basculante", tem(/basculante/)],
      ["Com Grade", p => /grade|quadricul/.test(texto(p)) && !/sem grade|s\/grade/.test(norm(p.t))]]]
  ];
  const oferta = p => p.v.some(v => v.o > v.p);

  let chave, itens = [], avisar = () => {}, est, grupos = [];
  const zerar = () => { est = { oferta: false, de: null, ate: null, sel: {} }; };
  const ativo = () => est.oferta || est.de != null || est.ate != null || Object.values(est.sel).some(s => s.size);
  const passa = p => (!est.oferta || oferta(p)) && (est.de == null || preco(p) >= est.de) && (est.ate == null || preco(p) <= est.ate) &&
    grupos.every(g => { const s = est.sel[g.id]; return !s || !s.size || g.ops.some((o, i) => s.has(i) && o[1](p)); });

  const aside = document.createElement("aside");
  aside.className = "ft-lateral";
  aside.id = "filtros";
  aside.setAttribute("aria-label", "Filtros de produtos");
  const botao = document.createElement("button");
  botao.type = "button";
  botao.className = "ft-abrir";
  botao.setAttribute("aria-controls", "filtros");
  const fundo = document.createElement("div");
  fundo.className = "ft-fundo";
  const gaveta = aberta => {
    aside.classList.toggle("ft-aberta", aberta);
    fundo.classList.toggle("ft-aberta", aberta);
    botao.setAttribute("aria-expanded", aberta);
    document.body.style.overflow = aberta ? "hidden" : "";
  };
  botao.onclick = () => gaveta(true);
  fundo.onclick = () => gaveta(false);
  addEventListener("hashchange", () => gaveta(false));
  addEventListener("keydown", e => e.key === "Escape" && aside.classList.contains("ft-aberta") && gaveta(false));

  function atualizar() {
    const n = itens.filter(passa).length, q = Object.values(est.sel).reduce((t, s) => t + s.size, +est.oferta + +(est.de != null || est.ate != null));
    aside.querySelector(".ft-limpar").hidden = !ativo();
    aside.querySelector(".ft-ver").textContent = `Ver ${n} ${n === 1 ? "produto" : "produtos"}`;
    botao.textContent = "☰ Filtrar produtos" + (q ? ` (${q})` : "");
  }

  function montar() {
    grupos = GRUPOS.map(([id, nome, ops]) => {
      if (!ops) ops = [...new Set(itens.flatMap(larguras))].sort((a, b) => a - b).map(n => [n + " cm", p => larguras(p).includes(n)]);
      return { id, nome, ops: ops.map(o => [o[0], o[1], itens.filter(o[1]).length]).filter(o => o[2]) };
    }).filter(g => g.ops.length);
    const precos = itens.map(preco), min = Math.floor(Math.min(...precos)), max = Math.ceil(Math.max(...precos, 0)), nOf = itens.filter(oferta).length;
    const lo = itens.length ? min : 0;
    aside.innerHTML = `<div class="ft-topo"><strong>Filtros</strong><button type="button" class="ft-limpar" hidden>Limpar filtros</button><button type="button" class="ft-fechar" aria-label="Fechar filtros">✕</button></div>
      <div class="ft-caixa"><label class="ft-chave"><span>Somente Ofertas (${nOf})</span><input type="checkbox" role="switch" data-oferta ${nOf ? "" : "disabled"}></label></div>
      <form class="ft-caixa ft-preco" novalidate><h3>Faixa de Preço</h3><div>
        <label>De R$<input type="number" inputmode="numeric" min="0" name="de" placeholder="${lo}"></label>
        <label>Até R$<input type="number" inputmode="numeric" min="0" name="ate" placeholder="${max}"></label>
        <button type="submit" aria-label="Aplicar faixa de preço">✓</button></div>
        <input type="range" min="${lo}" max="${max}" value="${max}" step="1" aria-label="Preço máximo">
        <p>${reais(lo)} a ${reais(max)}</p></form>` +
      grupos.map(g => `<fieldset class="ft-caixa"><legend>${g.nome}</legend><div class="ft-ops">${g.ops.map((o, i) => `<label><input type="checkbox" data-g="${g.id}" value="${i}"><span>${o[0]} (${o[2]})</span></label>`).join("")}</div></fieldset>`).join("") +
      `<button type="button" class="ft-ver"></button>`;
    atualizar();
  }

  aside.addEventListener("change", e => {
    const t = e.target;
    if (t.hasAttribute("data-oferta")) est.oferta = t.checked;
    else if (t.dataset.g) { const s = est.sel[t.dataset.g] || (est.sel[t.dataset.g] = new Set()); t.checked ? s.add(+t.value) : s.delete(+t.value); }
    else if (t.type === "range") { aside.querySelector("[name=ate]").value = t.value; est.ate = +t.value >= +t.max ? null : +t.value; }
    else return;
    atualizar(); avisar();
  });
  aside.addEventListener("input", e => { if (e.target.type === "range") aside.querySelector("[name=ate]").value = e.target.value; });
  aside.addEventListener("submit", e => {
    e.preventDefault();
    const f = e.target, v = n => f.elements[n].value === "" ? null : +f.elements[n].value;
    est.de = v("de"); est.ate = v("ate");
    const r = f.querySelector("[type=range]"); r.value = est.ate == null ? r.max : est.ate;
    atualizar(); avisar();
  });
  aside.addEventListener("click", e => {
    if (e.target.closest(".ft-limpar")) { zerar(); montar(); avisar(); }
    else if (e.target.closest(".ft-fechar,.ft-ver")) gaveta(false);
  });

  /* coloca a barra ao lado da grade, uma única vez por grade */
  function encaixar(grade) {
    if (grade.parentElement.classList.contains("ft-coluna")) return grade.parentElement;
    const layout = document.createElement("div"), col = document.createElement("div");
    layout.className = "ft-layout"; col.className = "ft-coluna";
    grade.before(layout);
    col.append(grade);
    layout.append(botao, aside, col, fundo);
    grade.classList.add("ft-grade");
    return col;
  }

  window.Filtros = {
    usar(id, lista, aoMudar) {
      const grade = document.getElementById("grade");
      if (!grade) return lista;
      avisar = aoMudar;
      const novo = id !== chave || !grade.parentElement.classList.contains("ft-coluna");
      if (novo) { chave = id; itens = lista.slice(); zerar(); }
      encaixar(grade);
      if (novo) montar();
      return lista.filter(passa);
    }
  };

  /* páginas /categorias/ */
  const cartoes = [...document.querySelectorAll("main article")].filter(a => a.querySelector("[data-modal]"));
  if (!cartoes.length || !/\/(categorias|porta-de-aluminio|basculantes)\//.test(location.pathname) || typeof P === "undefined") return;
  const grade = cartoes[0].parentElement, prod = new Map(cartoes.map(c => [c, P.find(p => p.f === c.querySelector("[data-modal]").dataset.modal)]));
  zerar();
  itens = [...prod.values()].filter(Boolean);
  const col = encaixar(grade), barra = document.createElement("div");
  barra.className = "ft-barra";
  barra.innerHTML = `<p aria-live="polite"></p><select aria-label="Ordenar"><option value="">Relevância</option><option value="1">Menor preço</option><option value="-1">Maior preço</option></select>`;
  const vazio = document.createElement("p");
  vazio.className = "ft-vazio"; vazio.textContent = "Nenhum produto com esses filtros.";
  col.prepend(barra); col.append(vazio);
  const ordem = barra.querySelector("select");
  avisar = () => {
    let n = 0;
    const o = +ordem.value, lista = o ? [...cartoes].sort((a, b) => o * (preco(prod.get(a)) - preco(prod.get(b)))) : cartoes;
    lista.forEach(c => { const ok = !prod.get(c) || passa(prod.get(c)); c.style.display = ok ? "" : "none"; n += ok; grade.append(c); });
    barra.querySelector("p").textContent = n + (n === 1 ? " produto" : " produtos");
    vazio.hidden = n > 0;
  };
  ordem.onchange = avisar;
  montar(); avisar();
})();
