/*!
 * geo.js — Conteúdo dinâmico por localização (Belo Horizonte e Minas Gerais)
 * Sem dependências. Carregue com <script src="/assets/js/geo.js" defer></script>
 *
 * Ordem de decisão (cascata):
 *   1) Parâmetro de URL  ?local= | ?bairro= | ?cidade=   -> salvo no sessionStorage
 *   2) Valor já salvo na sessão
 *   3) Geolocalização por IP (ipwho.is, depois ipapi.co), só se o estado for MG
 *   4) Fallback: não altera nada (o texto padrão do HTML permanece)
 *
 * Marcação no HTML:
 *   <span data-geo="local">sua região</span>                       -> "Savassi"
 *   <span data-geo="frase-com-preposicao">na sua região</span>      -> "na Savassi" / "em Belo Horizonte"
 *   <span data-geo="preposicao">em</span>                           -> "na" / "no" / "em"
 * O texto escrito dentro da tag é o padrão (SEO e carregamento instantâneo).
 */
(function (root) {
  'use strict';

  var CONFIG = {
    params: ['local', 'bairro', 'cidade'],   // ordem de prioridade na URL
    storageKey: 'geo_local_v4',
    timeoutMs: 4000,                          // limite de cada consulta por IP (4G do interior é lento)
    maxLen: 40,
    fadeMs: 180
  };

  /* ---------- Preposições ---------- */
  // Chave: nome sem acento e em minúsculas. Valor: preposição + artigo.
  // Quem não estiver aqui usa "em" (correto para cidades: em Contagem, em Betim...).
  var PREP = {
    'savassi': 'na', 'pampulha': 'na', 'serra': 'na', 'cidade nova': 'na',
    'lagoinha': 'na', 'floresta': 'na', 'liberdade': 'na', 'gloria': 'na',
    'centro': 'no', 'barreiro': 'no', 'buritis': 'no', 'sion': 'no',
    'belvedere': 'no', 'mangabeiras': 'no', 'castelo': 'no', 'gutierrez': 'no',
    'santo agostinho': 'no', 'santo antonio': 'no', 'anchieta': 'no',
    'cruzeiro': 'no', 'prado': 'no', 'luxemburgo': 'no', 'padre eustaquio': 'no',
    'jaragua': 'no', 'carmo': 'no', 'coracao eucaristico': 'no',
    'funcionarios': 'nos',
    'lourdes': 'em', 'santa tereza': 'em', 'venda nova': 'em', 'santa efigenia': 'em',
    'belo horizonte': 'em', 'contagem': 'em', 'betim': 'em', 'ibirite': 'em',
    'nova lima': 'em', 'santa luzia': 'em', 'ribeirao das neves': 'em',
    'sabara': 'em', 'vespasiano': 'em', 'sete lagoas': 'em', 'sarzedo': 'em',
    'uberlandia': 'em', 'juiz de fora': 'em'
  };

  // Grande BH: "Entrega rápida". Qualquer outra cidade de MG detectada por IP: entrega da própria loja.
  // Via URL (?local=) qualquer lugar é aceito, pois quem decide é o anúncio.
  var SERVED = {};
  ['belo horizonte','contagem','betim','nova lima','ibirite','ribeirao das neves','santa luzia','sabara',
   'vespasiano','lagoa santa','sete lagoas','sarzedo','mario campos','igarape','brumadinho','esmeraldas',
   'pedro leopoldo','caete','raposos','rio acima','sao jose da lapa','juatuba','mateus leme',
   'baldim','capim branco','confins','florestal','itaguara','itatiaiucu','jaboticatubas','matozinhos',
   'nova uniao','rio manso','sao joaquim de bicas','taquaracu de minas'
  ].forEach(function (k) { SERVED[k] = 1; });

  // Tipo de entrega do lugar aplicado: '' = rápida (Grande BH e bairros),
  // 'mg' = interior de MG (transporte próprio), 'url' = cidade vinda do ?cidade= (estado desconhecido)
  var envio = '';

  var SMALL = { 'de': 1, 'da': 1, 'do': 1, 'das': 1, 'dos': 1, 'e': 1 };

  /* ---------- Funções puras (testáveis) ---------- */
  function normalizeKey(s) {
    return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase().replace(/\s+/g, ' ').trim();
  }

  // Limpa e formata: "santo  agostinho" -> "Santo Agostinho"; "ribeirão das neves" -> "Ribeirão das Neves".
  // Retorna '' se o valor for inválido (evita injetar lixo vindo da URL).
  function formatPlace(raw) {
    if (raw == null) return '';
    var s = String(raw).replace(/[+_]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!s || s.length > CONFIG.maxLen) return '';
    // só letras (inclui acentos), espaços, hífen, apóstrofo e ponto
    if (!/^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ .'\-]*$/.test(s)) return '';
    return s.toLowerCase().split(' ').map(function (w, i) {
      if (i > 0 && SMALL[w]) return w;
      return w.charAt(0).toUpperCase() + w.slice(1);
    }).join(' ');
  }

  function getPreposition(place) {
    return PREP[normalizeKey(place)] || 'em';
  }

  function withPreposition(place) {
    return getPreposition(place) + ' ' + place;
  }

  // "Entrega rápida [prep + local] e região (demais cidades da lista), ..." sem repetir o local.
  var CIDADES_ENTREGA = ['Belo Horizonte', 'Contagem', 'Betim', 'Ibirité', 'Sarzedo'];
  function entregaFrase(place) {
    var key = normalizeKey(place);
    if (envio === 'mg') return 'Entrega da própria loja para ' + place;
    if (envio === 'url') return 'Entrega para ' + place;
    var outras = CIDADES_ENTREGA.filter(function (c) { return normalizeKey(c) !== key; });
    var lista = outras.length > 1 ? outras.slice(0, -1).join(', ') + ' e ' + outras[outras.length - 1] : outras.join('');
    return 'Entrega rápida ' + withPreposition(place) + ' e região (' + lista + ')';
  }

  function readUrlPlace(search) {
    var q;
    try { q = new URLSearchParams(search || ''); } catch (e) { return ''; }
    for (var i = 0; i < CONFIG.params.length; i++) {
      var v = formatPlace(q.get(CONFIG.params[i]));
      if (v) return v;
    }
    return '';
  }

  // Aceita as respostas do ipwho.is e do ipapi.co
  // Visitante do Brasil, mas de outro estado que não MG → true
  var BR_FRASE = 'com Envio para Todo o Brasil';
  function isBrazilOutsideMG(d) {
    if (!d || d.success === false || d.error) return false;
    var country = String(d.country_code || d.countryCode || '').toUpperCase();
    if (country !== 'BR') return false;
    var code = String(d.region_code || '').toUpperCase();
    var region = normalizeKey(d.region || '');
    if (!code && !region) return false;          // estado desconhecido: mantém o padrão
    return code !== 'MG' && region !== 'minas gerais';
  }
  function placeFromIpData(d) {
    if (!d || d.success === false || d.error) return '';
    var code = String(d.region_code || '').toUpperCase();
    var region = normalizeKey(d.region || '');
    if (code !== 'MG' && region !== 'minas gerais') return '';
    // Essas APIs não entregam bairro; se um dia entregarem, "district" tem prioridade
    var place = formatPlace(d.district || d.neighbourhood || d.city);
    return place;
  }

  /* ---------- Armazenamento ---------- */
  function store(place, src, br, tipo) {
    try { sessionStorage.setItem(CONFIG.storageKey, JSON.stringify({ p: place, s: src, b: br ? 1 : 0, e: tipo || '' })); } catch (e) {}
  }
  function load() {
    try {
      var o = JSON.parse(sessionStorage.getItem(CONFIG.storageKey) || 'null');
      if (o && typeof o.p === 'string') return o;
    } catch (e) {}
    return null;
  }

  /* ---------- Consulta por IP com timeout total ---------- */
  var ENDPOINTS = ['https://ipwho.is/', 'https://ipapi.co/json/'];

  function lookupByIp() {
    // ok = false: nenhuma consulta respondeu (não grava na sessão, tenta de novo na próxima página)
    var none = { ok: false, p: '', b: false };
    if (typeof fetch !== 'function' || typeof AbortController === 'undefined') return Promise.resolve(none);
    function tryAt(i) {
      if (i >= ENDPOINTS.length) return Promise.resolve(none);
      var ctl = new AbortController();
      var timer = setTimeout(function () { ctl.abort(); }, CONFIG.timeoutMs);
      return fetch(ENDPOINTS[i], { signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
        .then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); })
        .then(function (d) {
          if (!d || d.success === false || d.error) throw new Error('sem dados');
          clearTimeout(timer);
          return { ok: true, p: placeFromIpData(d), b: isBrazilOutsideMG(d) };
        })
        .catch(function () { clearTimeout(timer); return tryAt(i + 1); });
    }
    return tryAt(0);
  }
  function setText(el, text, instant) {
    if (el.textContent === text) return;
    if (instant) { el.textContent = text; return; }
    el.style.transition = 'opacity ' + CONFIG.fadeMs + 'ms ease';
    el.style.opacity = '0';
    setTimeout(function () {
      el.textContent = text;          // textContent: nunca interpreta HTML
      el.style.opacity = '1';
    }, CONFIG.fadeMs);
  }

  function apply(place, doc, instant) {
    doc = doc || document;
    var nodes = doc.querySelectorAll('[data-geo]');
    for (var i = 0; i < nodes.length; i++) {
      var kind = nodes[i].getAttribute('data-geo');
      if (kind === 'local') setText(nodes[i], place, instant);
      else if (kind === 'frase-com-preposicao') setText(nodes[i], withPreposition(place), instant);
      else if (kind === 'entrega') setText(nodes[i], entregaFrase(place), instant);
      else if (kind === 'preposicao') setText(nodes[i], getPreposition(place), instant);
    }
    if (doc.documentElement) {
      // definido antes de data-geo-local: quem observa a cidade já lê o tipo de entrega certo
      doc.documentElement.setAttribute('data-geo-envio', envio ? '1' : '0');
      doc.documentElement.setAttribute('data-geo-local', place);
    }
  }

  // Brasil fora de MG: só a frase do título muda; o resto fica com o texto padrão
  function applyBrazil(doc, instant) {
    doc = doc || document;
    var nodes = doc.querySelectorAll('[data-geo="frase-com-preposicao"]');
    for (var i = 0; i < nodes.length; i++) setText(nodes[i], BR_FRASE, instant);
    if (doc.documentElement) doc.documentElement.setAttribute('data-geo-local', 'brasil');
  }
  function run() {
    // 1) URL
    var fromUrl = readUrlPlace(root.location && root.location.search);
    if (fromUrl) {
      var q = new URLSearchParams(root.location.search);
      var soCidade = !formatPlace(q.get('local')) && !formatPlace(q.get('bairro'));
      envio = soCidade && !SERVED[normalizeKey(fromUrl)] ? 'url' : '';
      store(fromUrl, 'url', false, envio); apply(fromUrl); return;
    }
    // 2) Sessão
    var saved = load();
    if (saved) { envio = saved.e || ''; if (saved.p) apply(saved.p); else if (saved.b) applyBrazil(); return; }   // p vazio = já tentamos e não era cidade atendida
    // 3) IP
    lookupByIp().then(function (r) {
      if (!r.ok) return;
      envio = r.p && !SERVED[normalizeKey(r.p)] ? 'mg' : '';
      store(r.p || '', 'ip', r.b, envio);
      if (r.p) apply(r.p);                                  // 4) sem lugar: mantém o texto padrão
      else if (r.b) applyBrazil();                          //    Brasil fora de MG: "com Envio para Todo o Brasil"
    });
  }

  // Reaplica o lugar salvo sem animação (para conteúdo redesenhado por outros scripts, ex.: carrossel)
  function reapply() {
    var saved = load();
    if (saved) envio = saved.e || '';
    if (saved && saved.p) apply(saved.p, document, true);
    else if (saved && saved.b) applyBrazil(document, true);
  }

  var api = {
    formatPlace: formatPlace, getPreposition: getPreposition, withPreposition: withPreposition,
    readUrlPlace: readUrlPlace, entregaFrase: entregaFrase, placeFromIpData: placeFromIpData, apply: apply, reapply: reapply, run: run
  };
  root.GeoLocal = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;

  if (root.document) {
    if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', run);
    else run();
  }
})(typeof window !== 'undefined' ? window : globalThis);
