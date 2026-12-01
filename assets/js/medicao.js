/* Medição de audiência (Google Analytics). Só carrega depois que o visitante aceita. */
(() => {
const ID = "G-1KWDFMQK7K", CHAVE = "mar-cookies";
// fora do domínio oficial (testes e prévias) nada é medido
if (!/(^|\.)portasejanelasmarilandia\.com\.br$/.test(location.hostname)) return;
const ler = () => { try { return localStorage.getItem(CHAVE); } catch (e) { return null; } };
const salvar = v => { try { localStorage.setItem(CHAVE, v); } catch (e) {} };
let escolha = ler(), carregado = false;
function gtag() { window.dataLayer.push(arguments); }
const ativo = () => carregado && escolha === "sim";
function ligar() {
  window["ga-disable-" + ID] = false;
  if (carregado) { gtag("consent", "update", { analytics_storage: "granted" }); return; }
  carregado = true; window.dataLayer = window.dataLayer || [];
  gtag("consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
  gtag("js", new Date());
  gtag("config", ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
  const s = document.createElement("script"); s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + ID; document.head.appendChild(s);
}
function desligar() {
  window["ga-disable-" + ID] = true;
  if (carregado) gtag("consent", "update", { analytics_storage: "denied" });
  const dominios = ["", location.hostname, "." + location.hostname.replace(/^www\./, "")];
  document.cookie.split(";").map(c => c.split("=")[0].trim()).filter(n => /^_ga(_|$)/.test(n)).forEach(n =>
    dominios.forEach(d => { document.cookie = n + "=; Max-Age=0; path=/" + (d ? "; domain=" + d : ""); }));
}
const produtoDe = sku => {
  try { const [p, v] = achar(sku); return { currency: "BRL", value: v.p, items: [{ item_id: v.s, item_name: p.t, item_variant: v.n, price: v.p, quantity: 1 }] }; }
  catch (e) { return {}; }
};
/* registrado na janela, em captura: roda antes dos demais tratamentos de clique */
function aoClicar(ev) {
  if (!ativo() || !ev.target.closest) return;
  if (ev.type === "auxclick" && ev.button !== 1) return;
  const zap = ev.target.closest('a[href*="wa.me/"]');
  if (zap) {
    const completo = zap.href;
    gtag("event", "clique_whatsapp", { local: zap.id === "finalizar" ? "carrinho" : zap.id === "ppZap" ? "pagina_produto" : "outro" });
    // a mensagem pode conter CEP e dados do pedido: o Analytics enxerga só o endereço sem o texto
    zap.href = completo.split("?")[0];
    setTimeout(() => { zap.href = completo; }, 0);
    ev.preventDefault();
    const janela = window.open(completo, "_blank");
    if (janela) janela.opener = null; else location.href = completo;
    return;
  }
  if (ev.type !== "click") return;
  const add = ev.target.closest("[data-comprar]");
  if (add) { gtag("event", "add_to_cart", produtoDe(add.dataset.comprar)); return; }
  const comprar = ev.target.closest("a[data-modal], a[href^='#produto-']");
  if (comprar && /comprar/i.test(comprar.textContent)) gtag("event", "clique_comprar", { produto: comprar.dataset.modal || comprar.getAttribute("href").replace("#produto-", "") });
}
window.addEventListener("click", aoClicar, true);
window.addEventListener("auxclick", aoClicar, true);

function aviso() {
  if (document.getElementById("avisoCookies")) return;
  const d = document.createElement("div"); d.id = "avisoCookies"; d.setAttribute("role", "region"); d.setAttribute("aria-label", "Aviso de cookies");
  const politica = (document.querySelector('footer a[href$="#privacidade"]') || {}).href || "/#privacidade";
  d.innerHTML = '<p><b>Podemos medir sua visita?</b> Usamos cookies do Google Analytics, só se você aceitar, para entender o que melhorar na loja. <a href="' + politica + '">Política de Privacidade</a></p><div><button type="button" data-cookies="nao">Recusar</button><button type="button" data-cookies="sim">Aceitar</button></div>';
  d.addEventListener("click", ev => {
    const b = ev.target.closest("[data-cookies]"); if (!b) { if (ev.target.closest("a")) d.remove(); return; }
    escolha = b.dataset.cookies; salvar(escolha); escolha === "sim" ? ligar() : desligar(); d.remove();
  });
  document.body.appendChild(d);
}
const css = document.createElement("style");
css.textContent = "#avisoCookies{position:fixed;left:.75rem;right:.75rem;bottom:.75rem;z-index:90;max-width:40rem;margin:0 auto;display:flex;flex-wrap:wrap;gap:.75rem;align-items:center;background:#18181B;color:#fff;border-top:4px solid #FFD100;border-radius:1rem;padding:1rem;box-shadow:0 14px 40px rgba(0,0,0,.35);font-size:.85rem;line-height:1.45}#avisoCookies p{flex:1 1 16rem;margin:0}#avisoCookies a{color:#FFD100;text-decoration:underline}#avisoCookies div{display:flex;gap:.5rem;flex:1 0 auto;justify-content:flex-end}#avisoCookies button{flex:1;min-width:7rem;min-height:2.75rem;border:2px solid #FFD100;border-radius:.7rem;font-weight:800;cursor:pointer;background:transparent;color:#fff}#avisoCookies button[data-cookies=sim],#avisoCookies button:hover{background:#FFD100;color:#18181B}";
document.head.appendChild(css);
const link = document.querySelector('footer a[href$="#privacidade"]');
if (link) {
  const b = document.createElement("button"); b.type = "button"; b.textContent = "Preferências de cookies"; b.style.cssText = "display:block;text-align:left;cursor:pointer;margin-top:.5rem"; b.addEventListener("click", aviso);
  (link.closest("li") || link).after(b);
}
if (escolha === "sim") ligar(); else if (escolha !== "nao") aviso();
})();
