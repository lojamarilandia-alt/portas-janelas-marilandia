// Varre o site e grava painel/auditoria.json. Uso: node scripts/auditoria.cjs  (precisa do pacote playwright)
const fs = require('fs'), path = require('path'), http = require('http');
const { chromium } = require('playwright');
const ZAP_OFICIAL = '5531972592933', FIXO_OFICIAL = '553125261508';
const ZAP_DESENVOLVEDOR = '5531972693879'; // assinatura no rodapé
const RAIZ = path.resolve(__dirname, '..'), HOSTS = /^(www\.)?portasejanelasmarilandia\.com\.br$/;
const FORA = /^(painel|admin-duvidas|cdn-cgi|\.git|node_modules|scripts|supabase|apps-script)\//;
const listar = d => fs.readdirSync(path.join(RAIZ, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? listar(path.join(d, e.name)) : [path.join(d, e.name)]);
// como o GitHub Pages resolve um endereço
function arquivo(p) {
  let c; try { c = decodeURIComponent(p).replace(/^\//, ''); } catch { return null; }
  for (const t of c === '' || c.endsWith('/') ? [c + 'index.html'] : [c, c + '.html', c + '/index.html']) {
    const f = path.join(RAIZ, t);
    if (fs.existsSync(f) && fs.statSync(f).isFile()) return t;
  }
  return null;
}
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
(async () => {
  const srv = http.createServer((q, r) => {
    const f = arquivo(q.url.split(/[?#]/)[0]);
    if (!f) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
    // o 404 redireciona por script; sem desligar isso, a auditoria mede a tela de erro do navegador, não a página
    if (f === '404.html') return r.end(fs.readFileSync(path.join(RAIZ, f), 'utf8').replace('window.location.replace(', 'void('));
    fs.createReadStream(path.join(RAIZ, f)).pipe(r);
  });
  await new Promise(ok => srv.listen(8765, ok));
  const base = 'http://127.0.0.1:8765';
  const paginas = listar('.').filter(f => f.endsWith('.html') && !FORA.test(f) && !/^google\w+\.html$/.test(f))
    .filter(f => !/http-equiv=["']refresh/i.test(fs.readFileSync(path.join(RAIZ, f), 'utf8'))).sort();
  const navegador = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  const itens = [], titulos = new Map(), add = (tipo, pagina, detalhe = '') => itens.push({ tipo, pagina: '/' + pagina, detalhe });
  const fila = [...paginas], sociais = new Map();
  await Promise.all([1, 2].map(async () => {
    const aba = await navegador.newPage({ viewport: { width: 390, height: 800 } });
    await aba.route('**/*', r => r.request().url().startsWith(base) && !/\.(png|jpe?g|webp|gif|mp4|woff2?)(\?|$)/i.test(r.request().url()) ? r.continue() : r.abort());
    let erros = [];
    aba.on('pageerror', e => erros.push(e.message));
    for (let f; (f = fila.shift());) {
      erros = [];
      const url = base + '/' + f.replace(/(^|\/)index\.html$/, '$1');
      await aba.goto(url, { waitUntil: 'load' }); await aba.waitForTimeout(250);
      const d = await aba.evaluate(() => {
        const meta = n => document.querySelector(`meta[name="${n}"]`)?.content?.trim() || '';
        return {
          title: document.title.trim(), desc: meta('description'), viewport: meta('viewport'), robots: meta('robots'),
          canonical: document.querySelector('link[rel=canonical]')?.href || '',
          h1: [...document.querySelectorAll('h1')].filter(h => h.textContent.trim()).length,
          zap: !!document.querySelector('#ppZap[href*="wa.me/"]'),   // botão de orçamento do próprio produto
          contatos: [...document.querySelectorAll('a')].filter(a => /^(tel:|whatsapp:)|wa\.me|whatsapp\.com/i.test(a.getAttribute('href') || '') || a.classList.contains('zap'))
            .map(a => a.getAttribute('href') || ''),
          rastreador: !!document.querySelector('script[src*="rastreador.js"]'),
          links: [...document.querySelectorAll('a[href]')].map(a => a.href),
          redes: [...document.querySelectorAll('a')].filter(a => /(^|\.)(instagram\.com|facebook\.com|fb\.me|youtube\.com|youtu\.be|tiktok\.com|pinterest\.com)$/.test(a.hostname)
            || /instagram|facebook/i.test(a.getAttribute('aria-label') || '')).map(a => ({ url: a.href, novaAba: a.target === '_blank' })),
          imgs: [...document.querySelectorAll('img')].map(i => ({ src: i.getAttribute('src') ? i.src : '', alt: i.getAttribute('alt') }))
        };
      });
      const arq = u => { const x = new URL(u); return x.origin === base || HOSTS.test(x.hostname) ? x.pathname : null; };
      const quebrados = new Set(), pesadas = new Set(), semAlt = new Set();
      for (const l of d.links) { const p = /^https?:/.test(l) && arq(l); if (p && !p.startsWith('/cdn-cgi/') && !arquivo(p)) quebrados.add(p); }
      for (const i of d.imgs) {
        const p = i.src && /^https?:/.test(i.src) && arq(i.src);
        if (p) { const a = arquivo(p); if (!a) quebrados.add(p); else { const kb = fs.statSync(path.join(RAIZ, a)).size / 1024; if (kb > 300) pesadas.add(`${p} (${Math.round(kb)} KB)`); } }
        if (i.alt === null) semAlt.add(p || (i.src.startsWith('data:') ? 'imagem embutida na própria página' : i.src) || 'imagem sem endereço');   // alt="" é decorativa, de propósito
      }
      for (const r of d.redes) {
        const x = sociais.get(r.url) || { url: r.url, botoes: 0, semNovaAba: [] };
        x.botoes++; if (!r.novaAba && !x.semNovaAba.includes('/' + f)) x.semNovaAba.push('/' + f);
        sociais.set(r.url, x);
      }
      const numeros = new Set(), ruins = new Set();
      let contato = false;
      for (const h of d.contatos) {
        let u; try { u = new URL(h, url); } catch { ruins.add(h); continue; }
        if (u.protocol === 'tel:') {
          let n = u.pathname.replace(/\D/g, ''); if (n.length <= 11) n = '55' + n.replace(/^0/, '');
          if (n === ZAP_OFICIAL || n === FIXO_OFICIAL) contato = true; else numeros.add(h);
        } else if (/(^|\.)(wa\.me|whatsapp\.com)$/.test(u.hostname)) {
          const n = u.hostname === 'wa.me' ? u.pathname.slice(1) : u.searchParams.get('phone') || '';
          if (!n && u.searchParams.has('text')) continue;   // botão de compartilhar, sem destinatário
          if (n === ZAP_OFICIAL) contato = true; else if (n !== ZAP_DESENVOLVEDOR) numeros.add(h.split('?text=')[0]);
        } else ruins.add(h || '(botão sem endereço)');
      }
      numeros.forEach(x => add('numero', f, x));
      ruins.forEach(x => add('contatoRuim', f, x));
      if (!contato && f !== '404.html') add('semContato', f);
      quebrados.forEach(x => add('link', f, x));
      if (erros.length) add('js', f, erros[0].slice(0, 160));
      const produto = /^produtos\/(?!index\.html)/.test(f);
      if (produto && !d.zap) add('zap', f);
      if (f !== '404.html' && !d.rastreador) add('rastreador', f);
      if (!d.title) add('title', f);
      if (!d.viewport) add('viewport', f);
      pesadas.forEach(x => add('pesada', f, x));
      if (semAlt.size) add('alt', f, `${semAlt.size} imagem(ns), ex.: ${[...semAlt][0]}`);
      const indexavel = !/noindex/i.test(d.robots) && f !== '404.html';
      if (indexavel) {
        if (!d.desc) add('description', f);
        if (!d.h1) add('h1', f);
        const canon = d.canonical && arq(d.canonical);
        if (d.title && (!canon || arquivo(canon) === f)) titulos.set(d.title, [...(titulos.get(d.title) || []), f]);
      }
    }
  }));
  for (const [t, fs_] of titulos) if (fs_.length > 1) fs_.sort().forEach(f => add('duplicado', f, `"${t}" também em ${fs_.filter(o => o !== f).map(o => '/' + o).join(', ')}`));
  await navegador.close(); srv.close();
  itens.sort((a, b) => a.tipo.localeCompare(b.tipo) || a.pagina.localeCompare(b.pagina));
  fs.writeFileSync(path.join(RAIZ, 'painel/auditoria.json'), JSON.stringify({ data: new Date().toLocaleDateString('sv', { timeZone: 'America/Sao_Paulo' }), paginas: paginas.map(f => '/' + f), itens, sociais: [...sociais.values()].sort((a, b) => b.botoes - a.botoes) }));
  const n = {}; itens.forEach(i => n[i.tipo] = (n[i.tipo] || 0) + 1);
  console.log(paginas.length, 'páginas', n);
  for (const t of Object.keys(n)) console.log(t, itens.filter(i => i.tipo === t).slice(0, 4));
})();
