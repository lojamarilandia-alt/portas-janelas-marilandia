/* Rastreador leve: sem cookies e sem localStorage.
   Uso: <script src="/rastreador.js" data-url="..." data-key="..." defer></script> */
(function () {
  var tag = document.currentScript;
  var api = tag.dataset.url, key = tag.dataset.key;
  if (!api || !key) return;
  if (navigator.doNotTrack === '1' || navigator.globalPrivacyControl) return;
  if (navigator.webdriver || /^(localhost|127\.|file)/.test(location.hostname || 'file')) return;

  var id, path, visivel, desde;

  function uuid() {
    return ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, function (c) {
      return (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16);
    });
  }
  function enviar(fn, body) {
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
  function pagina(referrer) {
    if (location.pathname === path) return;
    if (id) tempo();
    path = location.pathname; id = uuid(); visivel = 0;
    desde = document.visibilityState === 'visible' ? Date.now() : null;
    var q = new URLSearchParams(location.search), host = '';
    try { host = new URL(referrer).hostname; } catch (e) {}
    if (host === location.hostname) host = '';
    enviar('track', {
      p_view: id, p_path: path, p_title: document.title, p_referrer: host,
      p_utm: q.get('utm_source') || '',
      p_ads: q.has('gclid') || q.has('gbraid') || q.has('wbraid'),
      p_device: matchMedia('(max-width: 768px)').matches ? 'Mobile' : 'Desktop'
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
