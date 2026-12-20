// Envia as palavras-chave do Search Console para o painel (Supabase), todo dia às 7h.
const SITE = 'sc-domain:portasejanelasmarilandia.com.br';
const SUPABASE_URL = 'https://iivwvkuewyyeobxoiobu.supabase.co';
const SUPABASE_CHAVE = 'sb_publishable_tixzjw4tkTrSXSRi9DNSbQ_EGSfV1-W';   // chave pública do site, pode ficar no código
const DIAS = 90;       // período que o painel consegue mostrar
const LOTE = 4000;     // linhas por envio ao banco

// Rode UMA vez: cria a senha, agenda o envio diário e mostra o comando para o Supabase
function configurar() {
  const props = PropertiesService.getScriptProperties();
  let senha = props.getProperty('SENHA');
  if (!senha) { senha = Utilities.getUuid() + Utilities.getUuid(); props.setProperty('SENHA', senha); }
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('importar').timeBased().everyDays(1).atHour(7).create();
  const hash = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, senha, Utilities.Charset.UTF_8)
    .map(b => ((b & 255) + 256).toString(16).slice(1)).join('');
  console.log("Cole no SQL Editor do Supabase e clique em Run:\n\ninsert into public.gsc_chave (hash) values ('" + hash + "') on conflict do nothing;");
}

function dia_(atras) { return Utilities.formatDate(new Date(Date.now() - atras * 864e5), 'America/Sao_Paulo', 'yyyy-MM-dd'); }

// consulta o Search Console, página por página (o Google devolve no máximo 25 mil linhas por vez)
function consultar_(corpo) {
  const todas = [];
  for (let inicio = 0; ; inicio += 25000) {
    const r = UrlFetchApp.fetch('https://www.googleapis.com/webmasters/v3/sites/' + encodeURIComponent(SITE) + '/searchAnalytics/query', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
      payload: JSON.stringify(Object.assign({ rowLimit: 25000, startRow: inicio }, corpo))
    });
    if (r.getResponseCode() !== 200) throw new Error('Google: ' + r.getContentText().slice(0, 300));
    const linhas = JSON.parse(r.getContentText()).rows || [];
    todas.push.apply(todas, linhas);
    if (linhas.length < 25000) break;
  }
  return todas;
}

function rpc_(nome, corpo) {
  const r = UrlFetchApp.fetch(SUPABASE_URL + '/rest/v1/rpc/' + nome, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { apikey: SUPABASE_CHAVE }, payload: JSON.stringify(corpo)
  });
  if (r.getResponseCode() >= 300) throw new Error('Supabase ' + nome + ': ' + r.getContentText().slice(0, 300));
  return r.getContentText();
}

function importar() {
  const senha = PropertiesService.getScriptProperties().getProperty('SENHA');
  if (!senha) throw new Error('Rode a função configurar primeiro.');
  const inicio = dia_(DIAS), fim = dia_(2);   // o Google fecha os números com uns 2 dias de atraso
  let total = 0;
  try {
    const porDia = consultar_({ startDate: inicio, endDate: fim, dimensions: ['date', 'query'] }).map(r => ({
      data: r.keys[0], palavra_chave: r.keys[1], cliques: r.clicks, impressoes: r.impressions, ctr: r.ctr, posicao: r.position }));
    if (!porDia.length) throw new Error('O Google não devolveu nenhuma busca para ' + inicio + ' a ' + fim + '.');
    const pares = consultar_({ startDate: inicio, endDate: fim, dimensions: ['query', 'page'] }).slice(0, 8000).map(r => ({
      termo: r.keys[0], pagina: r.keys[1], cliques: r.clicks, impressoes: r.impressions, posicao: r.position }));

    for (let i = 0; i < porDia.length; i += LOTE) {
      total += Number(rpc_('gsc_importar2', { p_token: senha, p_inicio: inicio, p_fim: fim,
        p_linhas: porDia.slice(i, i + LOTE), p_pares: i === 0 ? pares : null, p_limpar: i === 0 }));
    }
    rpc_('gsc_registrar', { p_token: senha, p_ok: true, p_inicio: inicio, p_fim: fim, p_linhas: porDia.length, p_erro: null });
    console.log(porDia.length + ' linhas de palavras-chave e ' + pares.length + ' de páginas enviadas.');
  } catch (e) {
    try { rpc_('gsc_registrar', { p_token: senha, p_ok: false, p_inicio: inicio, p_fim: fim, p_linhas: total, p_erro: String(e.message || e) }); } catch (e2) {}
    throw e;
  }
}
