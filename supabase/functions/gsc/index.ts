// Lê as palavras-chave do Google Search Console sem expor a chave no site.
// Segredos (Supabase > Edge Functions > Secrets), use UMA das opções:
//   GSC_SERVICE_ACCOUNT = conteúdo inteiro do arquivo JSON da conta de serviço
//   ou GSC_CLIENT_ID + GSC_CLIENT_SECRET + GSC_REFRESH_TOKEN
const SITE = 'sc-domain:portasejanelasmarilandia.com.br';
const ORIGENS = ['https://portasejanelasmarilandia.com.br', 'https://www.portasejanelasmarilandia.com.br'];

const b64 = (d: string | ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(typeof d === 'string' ? new TextEncoder().encode(d) : d)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function tokenGoogle() {
  const sa = Deno.env.get('GSC_SERVICE_ACCOUNT');
  let corpo: Record<string, string>;
  if (sa) {
    const c = JSON.parse(sa);
    const agora = Math.floor(Date.now() / 1000);
    const texto = b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) + '.' + b64(JSON.stringify({
      iss: c.client_email, scope: 'https://www.googleapis.com/auth/webmasters.readonly',
      aud: 'https://oauth2.googleapis.com/token', iat: agora, exp: agora + 3600,
    }));
    const der = Uint8Array.from(atob(c.private_key.replace(/-----[^-]+-----|\s/g, '')), (x) => x.charCodeAt(0));
    const chave = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
    const assinatura = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', chave, new TextEncoder().encode(texto));
    corpo = { grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: texto + '.' + b64(assinatura) };
  } else if (Deno.env.get('GSC_REFRESH_TOKEN')) {
    corpo = {
      grant_type: 'refresh_token', refresh_token: Deno.env.get('GSC_REFRESH_TOKEN')!,
      client_id: Deno.env.get('GSC_CLIENT_ID')!, client_secret: Deno.env.get('GSC_CLIENT_SECRET')!,
    };
  } else return null;
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams(corpo) });
  const j = await r.json();
  if (!r.ok) throw new Error('Google recusou a chave: ' + (j.error_description || j.error));
  return j.access_token as string;
}

Deno.serve(async (req: Request) => {
  const origem = req.headers.get('origin') ?? '';
  const cors = {
    'Access-Control-Allow-Origin': ORIGENS.includes(origem) ? origem : ORIGENS[0],
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
  const responder = (dados: unknown, status = 200) =>
    new Response(JSON.stringify(dados), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  try {
    // só lojista logado vê os dados
    const eh = await fetch(Deno.env.get('SUPABASE_URL') + '/rest/v1/rpc/eh_lojista', {
      method: 'POST', body: '{}',
      headers: { apikey: req.headers.get('apikey') ?? '', Authorization: req.headers.get('authorization') ?? '', 'Content-Type': 'application/json' },
    });
    if (!eh.ok || (await eh.json()) !== true) return responder({ erro: 'acesso negado' }, 403);

    const token = await tokenGoogle();
    if (!token) return responder({ configurado: false });

    const { dias } = await req.json().catch(() => ({ dias: 30 }));
    const n = Math.min(Math.max(Number(dias) || 30, 1), 90);
    const data = (atras: number) => new Date(Date.now() - atras * 864e5).toISOString().slice(0, 10);
    const r = await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE)}/searchAnalytics/query`, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      // o Google leva 2 a 3 dias para liberar os dados
      body: JSON.stringify({ startDate: data(n + 2), endDate: data(3), dimensions: ['query'], rowLimit: 50 }),
    });
    const j = await r.json();
    if (r.status === 403) throw new Error('A conta de serviço ainda não tem acesso ao domínio no Search Console (Configurações > Usuários e permissões), ou a API não foi ativada. Detalhe: ' + (j.error?.message ?? ''));
    if (!r.ok) throw new Error(j.error?.message || 'Erro ' + r.status);
    return responder({
      configurado: true, inicio: data(n + 2), fim: data(3),
      termos: (j.rows ?? []).map((l: any) => ({ q: l.keys[0], cliques: l.clicks, impressoes: l.impressions, posicao: l.position })),
    });
  } catch (e) {
    return responder({ erro: (e as Error).message }, 500);
  }
});
