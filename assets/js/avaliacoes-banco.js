/* Acesso ao Supabase (API REST), usado pelo site e pelo painel. */
(function () {
  'use strict';
  var c = window.MRL_BANCO || {};
  var url = String(c.url || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
  var chave = String(c.chave || '').trim();
  function papel(k) {
    try { return JSON.parse(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role; } catch (e) { return ''; }
  }
  var urlOk = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url);
  var secreta = /^sb_secret_/.test(chave) || papel(chave) === 'service_role';
  var publica = /^sb_publishable_/.test(chave) || papel(chave) === 'anon';
  if (secreta) console.error('Avaliações desligadas: há uma chave SECRETA em avaliacoes-config.js. Apague-a e gere outra no Supabase.');

  function pedir(caminho, op) {
    op = op || {};
    var h = { apikey: chave };
    if (op.token) h.Authorization = 'Bearer ' + op.token;
    if (op.corpo) h['Content-Type'] = 'application/json';
    if (op.prefer) h.Prefer = op.prefer;
    var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, 12000);
    return fetch(url + caminho, {
      method: op.metodo || 'GET', headers: h, signal: ctl.signal, cache: 'no-store',
      body: op.corpo ? JSON.stringify(op.corpo) : undefined
    }).then(function (r) {
      return r.text().then(function (txt) {
        var d = null;
        try { d = txt ? JSON.parse(txt) : null; } catch (e) { /* resposta não é JSON */ }
        if (!r.ok) {
          var erro = new Error((d && (d.message || d.msg || d.error_description)) || 'Erro ' + r.status);
          erro.status = r.status;
          throw erro;
        }
        return d;
      });
    }).finally(function () { clearTimeout(t); });
  }
  window.MRL_API = { pronto: urlOk && publica && !secreta, pedir: pedir };
})();
