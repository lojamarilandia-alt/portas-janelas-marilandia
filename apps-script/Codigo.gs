// Envia as palavras-chave do Search Console para o painel (Supabase)
const SITE = 'sc-domain:portasejanelasmarilandia.com.br';
const SUPABASE_URL = 'https://iivwvkuewyyeobxoiobu.supabase.co';
const SUPABASE_CHAVE = 'sb_publishable_tixzjw4tkTrSXSRi9DNSbQ_EGSfV1-W';   // chave pública do site, pode ficar no código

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

function importar() {
  const senha = PropertiesService.getScriptProperties().getProperty('SENHA');
  if (!senha) throw new Error('Rode a função configurar primeiro.');
  const dia = atras => Utilities.formatDate(new Date(Date.now() - atras * 864e5), 'America/Sao_Paulo', 'yyyy-MM-dd');
  const inicio = dia(30), fim = dia(1);

  const google = UrlFetchApp.fetch('https://www.googleapis.com/webmasters/v3/sites/' + encodeURIComponent(SITE) + '/searchAnalytics/query', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    payload: JSON.stringify({ startDate: inicio, endDate: fim, dimensions: ['date', 'query'], rowLimit: 25000 })
  });
  if (google.getResponseCode() !== 200) throw new Error('Google: ' + google.getContentText());

  const linhas = (JSON.parse(google.getContentText()).rows || []).map(r => ({
    data: r.keys[0], palavra_chave: r.keys[1], cliques: r.clicks, impressoes: r.impressions, ctr: r.ctr, posicao: r.position
  }));
  if (!linhas.length) { console.log('O Google não devolveu nenhuma busca.'); return; }

  const banco = UrlFetchApp.fetch(SUPABASE_URL + '/rest/v1/rpc/gsc_importar', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { apikey: SUPABASE_CHAVE },
    payload: JSON.stringify({ p_token: senha, p_inicio: inicio, p_fim: fim, p_linhas: linhas })
  });
  if (banco.getResponseCode() !== 200) throw new Error('Supabase: ' + banco.getContentText());
  console.log(banco.getContentText() + ' linhas enviadas.');
}
