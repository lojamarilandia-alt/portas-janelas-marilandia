/* Rastreador leve: sem cookies e sem localStorage.
   Uso: <script src="/rastreador.js" data-url="..." data-key="..." defer></script> */
(function () {
  var tag = document.currentScript;
  var api = tag.dataset.url, key = tag.dataset.key;
  if (!api || !key) return;
  if (navigator.doNotTrack === '1' || navigator.globalPrivacyControl) return;
  if (navigator.webdriver || /^(localhost|127\.|file)/.test(location.hostname || 'file')) return;

  var id, path, visivel, desde;

  // "Ignorar minhas visitas" (botão do painel)
  function ignorado() {
    try { return localStorage.getItem('mrl_ignorar') === '1'; } catch (e) { return false; }
  }

  function uuid() {
    return ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, function (c) {
      return (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16);
    });
  }
  // origem da visita, guardada só até fechar a aba
  var origem = null;
  try { origem = JSON.parse(sessionStorage.getItem('mrl_origem')); } catch (e) {}
  (function () {
    var q = new URLSearchParams(location.search), host = '';
    try { host = new URL(document.referrer).hostname; } catch (e) {}
    var interno = host === location.hostname;
    var o = {
      p_ref: interno ? '' : host, p_utm: q.get('utm_source') || '', p_medium: q.get('utm_medium') || '',
      p_ads: q.has('gclid') || q.has('gbraid') || q.has('wbraid')
    };
    // só o ChatGPT marca os próprios links; as outras IAs são reconhecidas pelo endereço de onde a pessoa veio
    var ia = !interno && !o.p_utm && !o.p_ads && host.match(/(?:^|\.)(chatgpt\.com|gemini\.google\.com|perplexity\.ai|copilot\.microsoft\.com|claude\.ai|grok\.com|deepseek\.com|meta\.ai)$/);
    if (ia) o.p_utm = ia[1];
    var chegouDeFora = o.p_ref || o.p_utm || o.p_ads;
    if (chegouDeFora || (!origem && !interno)) {
      origem = o;
      try { sessionStorage.setItem('mrl_origem', JSON.stringify(o)); } catch (e) {}
    }
  })();

  function enviar(fn, body) {
    if (ignorado()) return Promise.resolve();
    return fetch(api + '/rest/v1/rpc/' + fn, {
      method: 'POST', keepalive: true,
      headers: { apikey: key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).catch(function () {});
  }
  function tempo() {
    if (desde !== null) { visivel += Date.now() - desde; desde = null; }
    if (id) enviar('track_time', { p_view: id, p_ms: Math.round(visivel) });
  }

  // sinal a cada minuto com a aba visível, para o "online agora"
  setInterval(function () {
    if (id && desde !== null) enviar('track_time', { p_view: id, p_ms: Math.round(visivel + Date.now() - desde) });
  }, 60000);

  // cliques no WhatsApp e em botões de orçamento
  var ZAP = /^(https?:\/\/(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com)\/|whatsapp:)/i;
  var ultimoZap = 0, ultimo = {};
  function evento(tipo, banner) {
    var agora = Date.now();
    if (tipo === 'whatsapp') ultimoZap = agora;
    if (agora - (ultimo[tipo] || 0) < 1500) return;   // clique duplo
    ultimo[tipo] = agora;
    var dados = { p_kind: tipo, p_path: location.pathname, p_title: (banner ? 'Banner ' + banner + ' · ' : '') + document.title, p_known: !!origem };
    for (var k in origem || {}) dados[k] = origem[k];
    enviar('track_event', dados);
  }
  // links e ícones das redes da loja
  function redeDoLink(el) {
    var h = el.href ? String(el.hostname || '') : '';
    var redes = [['Instagram', /(^|\.)instagram\.com$/], ['Facebook', /(^|\.)(facebook\.com|fb\.me)$/],
      ['YouTube', /(^|\.)(youtube\.com|youtu\.be)$/], ['TikTok', /(^|\.)tiktok\.com$/], ['Pinterest', /(^|\.)(pinterest\.com|pin\.it)$/]];
    for (var i = 0; i < redes.length; i++) if (redes[i][1].test(h)) return redes[i][0];
  }
  function clique(e) {
    var el = e.target.closest && e.target.closest('a, button, [role="button"], input[type="submit"]');
    if (!el || (e.type === 'auxclick' && e.button !== 1)) return;
    if (el.href && ZAP.test(el.href)) return evento('whatsapp', el.getAttribute('data-banner'));
    var rede = redeDoLink(el);
    if (rede) return enviar('track_social', { p_rede: rede, p_path: location.pathname });
    if (/or[çc]amento/i.test(el.textContent || el.value || '')) {
      var antes = Date.now();
      setTimeout(function () { if (ultimoZap < antes) evento('orcamento'); }, 0);
    }
  }
  window.addEventListener('click', clique, true);
  window.addEventListener('auxclick', clique, true);
  // o que os clientes pesquisam (campo de busca do site), só quando enviam a busca
  window.addEventListener('submit', function (e) {
    if (!e.target || e.target.id !== 'busca') return;
    var campo = e.target.querySelector('input[type="search"]');
    var termo = campo && campo.value.trim();
    if (termo) enviar('track_event', { p_kind: 'busca', p_path: location.pathname, p_title: document.title, p_term: termo.slice(0, 100) });
  }, true);

  var abrir = window.open;
  window.open = function (url) {
    if (url && ZAP.test(String(url))) evento('whatsapp');
    return abrir.apply(this, arguments);
  };
  // rolagem de metade da página e cidade aproximada (a que o geo.js já descobriu)
  var rolou = null;
  function rolagem() {
    if (!id || rolou === id || document.visibilityState !== 'visible') return;
    if ((window.scrollY + window.innerHeight) / document.documentElement.scrollHeight < 0.5) return;
    rolou = id;
    enviar('track_funil', { p_view: id, p_scrolled: true });
  }
  window.addEventListener('scroll', rolagem, { passive: true });
  function depois(visita) {
    setTimeout(function () {
      if (visita !== id) return;
      var cidade = '';
      try { cidade = (JSON.parse(sessionStorage.getItem('geo_local_v1')) || {}).p || ''; } catch (e) {}
      enviar('track_funil', { p_view: visita, p_city: String(cidade).slice(0, 40) });
      rolagem();
    }, 4000);
  }

  function pagina(referrer) {
    if (location.pathname === path) return;
    if (id) tempo();
    path = location.pathname; id = uuid(); visivel = 0;
    desde = document.visibilityState === 'visible' ? Date.now() : null;
    var q = new URLSearchParams(location.search), host = '';
    try { host = new URL(referrer).hostname; } catch (e) {}
    if (host === location.hostname) host = '';
    var termoAnuncio = q.get('utm_term'), visita = id;
    enviar('track', {
      p_view: id, p_path: path, p_title: /^\/(index\.html)?$/.test(path) ? 'Página inicial' : document.title, p_referrer: host,
      p_utm: q.get('utm_source') || '',
      p_medium: q.get('utm_medium') || '',
      p_campaign: q.get('utm_campaign') || '',
      p_ads: q.has('gclid') || q.has('gbraid') || q.has('wbraid'),
      p_device: matchMedia('(max-width: 768px)').matches ? 'Mobile' : 'Desktop'
    }).then(function () {
      depois(visita);
      if (termoAnuncio) enviar('track_term', { p_view: visita, p_term: termoAnuncio.slice(0, 100) });
    });
  }

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') tempo(); else desde = Date.now();
  });
  window.addEventListener('pagehide', tempo);

  // sites em React/Next (navegação sem recarregar)
  var push = history.pushState;
  history.pushState = function () {
    push.apply(this, arguments);
    setTimeout(function () { pagina(location.href); }, 300);
  };
  window.addEventListener('popstate', function () { pagina(location.href); });

  pagina(document.referrer);
})();
