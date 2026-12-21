/* Painel /admin da Portas e Janelas Marilândia.
   A proteção de verdade está nas regras do banco (supabase/admin-1-schema.sql e admin-3-funcoes.sql):
   sem login de lojista, a API não entrega nem aceita nada. Este arquivo só monta as telas.
   Usa o mesmo login do /painel/ (mesma sessão do navegador). */
(function () {
  'use strict';
  if (window.top !== window.self) { document.body.textContent = 'Abra o painel direto no navegador.'; return; }

  // Troque para true quando a Etapa 4 (geração automática do site) estiver no ar.
  var AUTOMACAO_LIGADA = true;

  var BANCO = window.MRL_BANCO || {};
  var CHAVE_SESSAO = 'mrl_painel';
  var $ = function (id) { return document.getElementById(id); };
  var sessao = null;
  var cache = { produtos: null, categorias: null };
  var ed = null;          // produto em edição
  var sujo = false;       // há mudanças não salvas na tela
  var cfgEd = null, banEd = null;

  // ---------- utilidades ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function slugar(t) {
    return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 110);
  }
  function brl(n) { return n == null || n === '' ? '' : Number(n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function lerBRL(s) {
    s = String(s == null ? '' : s).replace(/[R$\s]/g, '');
    if (!s) return null;
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    var n = Number(s);
    return isFinite(n) ? Math.round(n * 100) / 100 : NaN;
  }
  function dataBR(iso) { try { return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }); } catch (e) { return ''; } }
  function urlFoto(f) {
    if (!f || !f.caminho) return '';
    return f.origem === 'repo' ? '/' + f.caminho.replace(/^\//, '') : BANCO.url + '/storage/v1/object/public/fotos-produtos/' + f.caminho;
  }
  function toast(msg, erro) {
    var d = document.createElement('div'); d.className = 'toast' + (erro ? ' erro' : ''); d.textContent = msg;
    $('toasts').append(d); setTimeout(function () { d.remove(); }, erro ? 8000 : 3500);
  }
  function modal(html) { $('caixa').innerHTML = html; $('modal').hidden = false; var b = $('caixa').querySelector('button,input,textarea'); if (b) b.focus(); }
  function fechar() { $('modal').hidden = true; $('caixa').innerHTML = ''; }
  function confirmar(titulo, texto, rotulo, perigo) {
    return new Promise(function (ok) {
      modal('<h2>' + esc(titulo) + '</h2><p>' + esc(texto) + '</p><div class="acoes"><button class="btn ' + (perigo ? 'verm' : 'azul') + '" id="cSim">' + esc(rotulo || 'Confirmar') + '</button><button class="btn" id="cNao">Cancelar</button></div>');
      $('cSim').onclick = function () { fechar(); ok(true); };
      $('cNao').onclick = function () { fechar(); ok(false); };
    });
  }

  // ---------- sessão e API ----------
  function guardar(d) {
    sessao = d ? { token: d.access_token, renovar: d.refresh_token, ate: Date.now() + (d.expires_in - 60) * 1000 } : null;
    try { if (sessao) sessionStorage.setItem(CHAVE_SESSAO, JSON.stringify(sessao)); else sessionStorage.removeItem(CHAVE_SESSAO); } catch (e) { /* sem armazenamento */ }
  }
  function sair(msg) {
    guardar(null); cache = { produtos: null, categorias: null };
    $('app').hidden = true; $('entrar').hidden = false; $('erroLogin').textContent = msg || '';
  }
  async function pedir(caminho, op) {
    op = op || {};
    var h = { apikey: BANCO.chave };
    if (op.token) h.Authorization = 'Bearer ' + op.token;
    if (op.corpo !== undefined && !(op.corpo instanceof Blob)) h['Content-Type'] = 'application/json';
    Object.assign(h, op.cab || {});
    var r = await fetch(BANCO.url + caminho, { method: op.metodo || 'GET', headers: h, body: op.corpo === undefined ? undefined : (op.corpo instanceof Blob ? op.corpo : JSON.stringify(op.corpo)) });
    var txt = await r.text(), j = null;
    try { j = txt ? JSON.parse(txt) : null; } catch (e) { j = { message: txt }; }
    if (!r.ok) {
      var m = (j && (j.message || j.error_description || j.msg || j.error)) || ('Erro ' + r.status);
      throw Object.assign(new Error(m), { status: r.status });
    }
    return j;
  }
  async function api(caminho, op) {
    if (!sessao) throw new Error('sem_sessao');
    if (Date.now() >= sessao.ate) {
      try { guardar(await pedir('/auth/v1/token?grant_type=refresh_token', { metodo: 'POST', corpo: { refresh_token: sessao.renovar } })); }
      catch (e) { sair('Sua sessão terminou. Entre de novo.'); throw e; }
    }
    op = Object.assign({}, op, { token: sessao.token });
    try { return await pedir(caminho, op); }
    catch (e) { if (e.status === 401) sair('Sua sessão terminou. Entre de novo.'); throw e; }
  }
  var rest = function (p, op) { return api('/rest/v1/' + p, op); };
  var rpc = function (nome, args) { return rest('rpc/' + nome, { metodo: 'POST', corpo: args || {} }); };

  // ---------- dados em cache ----------
  async function categorias(forcar) {
    if (!cache.categorias || forcar) cache.categorias = await rest('categorias?select=*&order=ordem,id');
    return cache.categorias;
  }
  async function produtos(forcar) {
    if (!cache.produtos || forcar) {
      cache.produtos = await rest('produtos?select=codigo,slug,titulo,categoria_id,ativo,lancamento,atualizado_em,variacoes(id,preco,preco_de,em_estoque),fotos(origem,caminho,ordem)&order=ordem,codigo&limit=1000');
    }
    return cache.produtos;
  }
  async function atualizarSelo() {
    try { $('selo').hidden = !(await rpc('ha_mudancas_pendentes')); } catch (e) { /* ignora */ }
  }
  function mexeu() { cache.produtos = null; atualizarSelo(); }

  // ---------- rotas ----------
  var rotas = { '': telaInicio, produtos: telaProdutos, produto: telaProduto, categorias: telaCategorias, loja: telaLoja, publicacoes: telaPublicacoes };
  async function rota() {
    var partes = (location.hash.replace(/^#\/?/, '') || '').split('/');
    var nome = partes[0] || '';
    var f = rotas[nome] || telaInicio;
    document.querySelectorAll('#menu a').forEach(function (a) {
      var r = a.dataset.r, ativo = (r === 'inicio' && nome === '') || r === nome || (r === 'produtos' && nome === 'produto');
      if (ativo) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    $('conteudo').innerHTML = '<p class="carregando">Carregando…</p>';
    try { await f(partes[1] ? decodeURIComponent(partes[1]) : ''); }
    catch (e) {
      if (e.message !== 'sem_sessao') $('conteudo').innerHTML = '<div class="cartao"><h2>Não foi possível carregar</h2><p class="erro">' + esc(e.message) + '</p><p class="mudo">Se aparecer "relation does not exist", falta rodar os arquivos SQL no Supabase.</p></div>';
    }
    window.scrollTo(0, 0);
  }
  var voltando = false;
  window.addEventListener('hashchange', async function () {
    if (voltando) { voltando = false; return; }
    if (sujo && !(await confirmar('Sair sem salvar?', 'Há alterações nesta tela que ainda não foram salvas.', 'Sair mesmo assim', true))) { voltando = true; history.back(); return; }
    sujo = false; rota();
  });
  window.addEventListener('beforeunload', function (e) { if (sujo) { e.preventDefault(); e.returnValue = ''; } });

  // ---------- INÍCIO ----------
  async function telaInicio() {
    var r = await Promise.all([produtos(true), rest('publicacoes?select=id,criado_em,observacao,status,detalhe&order=id.desc&limit=3'), rpc('ha_mudancas_pendentes')]);
    var P = r[0], pubs = r[1], pend = r[2];
    var ativos = P.filter(function (p) { return p.ativo; });
    var semFoto = ativos.filter(function (p) { return !p.fotos.length; });
    var semPreco = ativos.filter(function (p) { return !p.variacoes.length; });
    var esgot = ativos.filter(function (p) { return p.variacoes.length && p.variacoes.every(function (v) { return !v.em_estoque; }); });
    var h = '<h1>Início</h1>';
    h += pend ? '<div class="aviso-caixa"><b>Há alterações não publicadas.</b> O site ainda mostra a versão anterior. Quando revisar, clique em <b>Publicar</b> (canto superior direito).</div>' : '<div class="cartao">Tudo o que está aqui já foi publicado.</div>';
    h += '<div class="grade g3">' + [['Produtos ativos', ativos.length], ['Rascunhos (inativos)', P.length - ativos.length], ['Ativos sem foto', semFoto.length], ['Ativos sem variação/preço', semPreco.length], ['Totalmente esgotados', esgot.length]]
      .map(function (c) { return '<div class="cartao num">' + c[1] + '<small>' + c[0] + '</small></div>'; }).join('') + '</div>';
    var pr = semFoto.concat(semPreco);
    if (pr.length) h += '<div class="cartao"><h2>Precisam de atenção antes de publicar</h2>' + pr.map(function (p) { return '<p><a href="#/produto/' + esc(p.codigo) + '">' + esc(p.titulo) + '</a> <span class="etq am">' + (p.fotos.length ? 'sem preço' : 'sem foto') + '</span></p>'; }).join('') + '</div>';
    h += '<div class="cartao"><h2>Últimas publicações</h2>' + (pubs.length ? pubs.map(function (b) { return '<p>#' + b.id + ' · ' + dataBR(b.criado_em) + ' · ' + etqStatus(b.status) + ' ' + esc(b.observacao) + '</p>'; }).join('') : '<p class="mudo">Nenhuma ainda.</p>') + '</div>';
    $('conteudo').innerHTML = h;
  }
  function etqStatus(s) {
    var m = { pendente: ['am', 'Na fila'], publicando: ['am', 'Publicando'], no_ar: ['ok', 'No ar'], erro: ['no', 'Erro'], substituida: ['', 'Substituída'] }[s] || ['', s];
    return '<span class="etq ' + m[0] + '">' + m[1] + '</span>';
  }

  // ---------- PRODUTOS (lista) ----------
  var filtro = { q: '', cat: '', st: '' };
  async function telaProdutos() {
    var r = await Promise.all([produtos(true), categorias()]);
    var cats = r[1];
    $('conteudo').innerHTML = '<div class="cab"><h1>Produtos</h1><span class="espaco"></span><a class="btn azul" href="#/produto/novo">+ Novo produto</a></div>' +
      '<div class="cartao"><div class="filtros"><input id="fQ" type="search" placeholder="Buscar por nome ou código" value="' + esc(filtro.q) + '" aria-label="Buscar">' +
      '<select id="fCat" aria-label="Categoria"><option value="">Todas as categorias</option>' + cats.map(function (c) { return '<option value="' + c.id + '"' + (String(c.id) === filtro.cat ? ' selected' : '') + '>' + esc(c.nome) + '</option>'; }).join('') + '</select>' +
      '<select id="fSt" aria-label="Situação">' + [['', 'Todos'], ['ativo', 'Ativos'], ['inativo', 'Rascunhos/inativos'], ['semfoto', 'Sem foto'], ['esgotado', 'Esgotados']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === filtro.st ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="cartao"><p id="contagem" class="mudo"></p><table class="tab-prod"><thead><tr><th></th><th>Produto</th><th>Categoria</th><th>Preço</th><th>Situação</th><th></th></tr></thead><tbody id="linhas"></tbody></table></div>';
    ['fQ', 'fCat', 'fSt'].forEach(function (id) { $(id).oninput = function () { filtro = { q: $('fQ').value, cat: $('fCat').value, st: $('fSt').value }; linhas(); }; });
    linhas();
  }
  function linhas() {
    var cats = {}; cache.categorias.forEach(function (c) { cats[c.id] = c.nome; });
    var q = slugar(filtro.q).replace(/-/g, '');
    var L = cache.produtos.filter(function (p) {
      if (q && (slugar(p.titulo).replace(/-/g, '') + p.codigo).indexOf(q) < 0) return false;
      if (filtro.cat && String(p.categoria_id) !== filtro.cat) return false;
      if (filtro.st === 'ativo' && !p.ativo) return false;
      if (filtro.st === 'inativo' && p.ativo) return false;
      if (filtro.st === 'semfoto' && p.fotos.length) return false;
      if (filtro.st === 'esgotado' && !(p.variacoes.length && p.variacoes.every(function (v) { return !v.em_estoque; }))) return false;
      return true;
    });
    $('contagem').textContent = L.length + ' de ' + cache.produtos.length + ' produtos';
    $('linhas').innerHTML = L.map(function (p) {
      var fs = p.fotos.slice().sort(function (a, b) { return a.ordem - b.ordem; });
      var min = p.variacoes.length ? Math.min.apply(null, p.variacoes.map(function (v) { return Number(v.preco); })) : null;
      var todosEsg = p.variacoes.length && p.variacoes.every(function (v) { return !v.em_estoque; });
      return '<tr><td>' + (fs[0] ? '<img class="mini" loading="lazy" alt="" src="' + esc(urlFoto(fs[0])) + '">' : '<span class="mini"></span>') + '</td>' +
        '<td><a href="#/produto/' + esc(p.codigo) + '"><b>' + esc(p.titulo) + '</b></a><br><span class="mudo">' + esc(p.codigo) + ' · ' + p.variacoes.length + ' variações · ' + p.fotos.length + ' fotos</span></td>' +
        '<td>' + esc(cats[p.categoria_id] || '') + '</td><td>' + (min == null ? '<span class="etq no">sem preço</span>' : 'a partir de R$ ' + brl(min)) + '</td>' +
        '<td>' + (p.ativo ? '<span class="etq ok">Ativo</span>' : '<span class="etq">Inativo</span>') + (p.lancamento ? ' <span class="etq">Lançamento</span>' : '') + (todosEsg ? ' <span class="etq no">Esgotado</span>' : '') + (!p.fotos.length ? ' <span class="etq am">Sem foto</span>' : '') + '</td>' +
        '<td><div class="acoes"><button class="btn peq ' + (p.ativo ? 'azul' : 'verm') + '" data-tgat="' + esc(p.codigo) + '" title="Clique para ' + (p.ativo ? 'tirar do ar' : 'colocar no ar') + '">' + (p.ativo ? 'No ar ✓' : 'Fora do ar') + '</button><button class="btn peq ' + (todosEsg ? 'verm' : 'azul') + '" data-tgest="' + esc(p.codigo) + '" title="Clique para ' + (todosEsg ? 'marcar em estoque' : 'marcar esgotado') + '">' + (todosEsg ? 'Esgotado' : 'Em estoque ✓') + '</button><a class="btn peq" href="#/produto/' + esc(p.codigo) + '">Editar</a><button class="btn peq" data-dup="' + esc(p.codigo) + '">Duplicar</button><button class="btn peq verm" data-del="' + esc(p.codigo) + '">Excluir</button></div></td></tr>';
    }).join('') || '<tr><td colspan="6" class="mudo">Nenhum produto encontrado.</td></tr>';
    $('linhas').querySelectorAll('[data-tgat]').forEach(function (b) { b.onclick = async function () {
      var p = cache.produtos.find(function (x) { return x.codigo === b.dataset.tgat; }); if (!p) return;
      b.disabled = true;
      try { await rest('produtos?codigo=eq.' + encodeURIComponent(p.codigo), { metodo: 'PATCH', corpo: { ativo: !p.ativo } }); toast(!p.ativo ? 'Produto marcado como ativo. Clique em Publicar para ir ao ar.' : 'Produto marcado para sair do ar. Clique em Publicar.'); mexeu(); telaProdutos(); } catch (e) { toast(e.message, true); b.disabled = false; } }; });
    $('linhas').querySelectorAll('[data-tgest]').forEach(function (b) { b.onclick = async function () {
      var p = cache.produtos.find(function (x) { return x.codigo === b.dataset.tgest; }); if (!p || !p.variacoes.length) return;
      var esg = p.variacoes.every(function (v) { return !v.em_estoque; }); b.disabled = true;
      try { for (var i = 0; i < p.variacoes.length; i++) await rest('variacoes?id=eq.' + p.variacoes[i].id, { metodo: 'PATCH', corpo: { em_estoque: esg } }); toast(esg ? 'Produto em estoque. Clique em Publicar.' : 'Produto esgotado. Clique em Publicar.'); mexeu(); telaProdutos(); } catch (e) { toast(e.message, true); b.disabled = false; } }; });
    $('linhas').querySelectorAll('[data-dup]').forEach(function (b) { b.onclick = function () { duplicar(b.dataset.dup); }; });
    $('linhas').querySelectorAll('[data-del]').forEach(function (b) { b.onclick = function () { excluir(b.dataset.del); }; });
  }
  async function excluir(cod) {
    var p = cache.produtos.find(function (x) { return x.codigo === cod; });
    if (!await confirmar('Excluir este produto?', '"' + (p ? p.titulo : cod) + '" será apagado do rascunho com suas variações e fotos. Ele só sai do site quando você publicar. Se tiver dúvida, prefira desativar. Isso não pode ser desfeito.', 'Excluir produto', true)) return;
    try { await rpc('excluir_produto', { cod: cod }); toast('Produto excluído do rascunho.'); mexeu(); telaProdutos(); } catch (e) { toast(e.message, true); }
  }
  async function duplicar(cod) {
    try {
      var o = (await rest('produtos?codigo=eq.' + encodeURIComponent(cod) + '&select=*,variacoes(*),fotos(*)'))[0];
      var novo = await rpc('proximo_codigo');
      var sl = o.slug.slice(0, 100) + '-copia'; var n = 1;
      var usados = (await produtos()).map(function (x) { return x.slug; });
      while (usados.indexOf(sl) >= 0) { n++; sl = o.slug.slice(0, 95) + '-copia-' + n; }
      var corpo = Object.assign({}, o, { codigo: novo, slug: sl, titulo: o.titulo + ' (cópia)', ativo: false, lancamento: false,
        variacoes: o.variacoes.map(function (v, i) { return { sku: 'MRL-' + novo.toUpperCase() + '-V' + String(i + 1).padStart(2, '0'), nome: v.nome, atributos: v.atributos, preco: v.preco, preco_de: v.preco_de, em_estoque: v.em_estoque }; }),
        fotos: o.fotos.sort(function (a, b) { return a.ordem - b.ordem; }).map(function (f) { return { origem: f.origem, caminho: f.caminho, legenda: f.legenda }; }) });
      await rpc('salvar_produto', { p: corpo });
      toast('Cópia criada como inativa. Revise e ative quando estiver pronta.'); mexeu(); location.hash = '#/produto/' + novo;
    } catch (e) { toast(e.message, true); }
  }

  // ---------- EDITOR DE PRODUTO ----------
  function vazio(cods) {
    return { novo: true, codigo: cods, slug: '', slugTocado: false, titulo: '', categoria_id: '', marca: '', resumo: '', materiais: [], lancamento: false, ativo: false, foto_card: '',
      desc: { intro: '', itens: [], inclui: '', faq: [], blocos: [] }, variacoes: [novaVar(cods, 0)], fotos: [] };
  }
  function novaVar(cod, i) { return { id: null, sku: 'MRL-' + String(cod).toUpperCase() + '-V' + String(i + 1).padStart(2, '0'), nome: '', atributos: {}, preco: '', preco_de: '', em_estoque: true }; }

  async function telaProduto(cod) {
    await categorias(true);
    if (cod === 'novo') ed = vazio(await rpc('proximo_codigo'));
    else {
      var o = (await rest('produtos?codigo=eq.' + encodeURIComponent(cod) + '&select=*,variacoes(*),fotos(*)'))[0];
      if (!o) { $('conteudo').innerHTML = '<div class="cartao"><h2>Produto não encontrado</h2><a href="#/produtos">Voltar</a></div>'; return; }
      var d = o.descricao || {};
      ed = { novo: false, codigo: o.codigo, slug: o.slug, slugTocado: true, titulo: o.titulo, categoria_id: o.categoria_id, marca: o.marca || '', resumo: o.resumo || '', materiais: o.materiais || [],
        lancamento: o.lancamento, ativo: o.ativo, foto_card: o.foto_card || '', slugOriginal: o.slug,
        desc: { intro: d.intro || '', itens: d.itens || [], inclui: d.inclui || '', faq: d.faq || [], blocos: d.blocos || [], extra: d },
        variacoes: o.variacoes.sort(function (a, b) { return a.ordem - b.ordem; }).map(function (v) { return { id: v.id, sku: v.sku, nome: v.nome, atributos: v.atributos || {}, preco: brl(v.preco), preco_de: v.preco_de == null ? '' : brl(v.preco_de), em_estoque: v.em_estoque }; }),
        fotos: o.fotos.sort(function (a, b) { return a.ordem - b.ordem; }).map(function (f) { return { origem: f.origem, caminho: f.caminho, legenda: f.legenda || '' }; }) };
    }
    sujo = false;
    desenharProduto();
  }

  function desenharProduto() {
    var cats = cache.categorias;
    var h = '<div class="cab"><a href="#/produtos">← Produtos</a><h1>' + (ed.novo ? 'Novo produto' : esc(ed.titulo || 'Produto')) + '</h1><span class="espaco"></span>' +
      (!ed.novo ? '<a class="btn" target="_blank" rel="noopener" href="/produtos/' + esc(ed.slugOriginal) + '/">Ver no site ↗</a>' : '') + '</div>';
    h += '<div class="cartao sec"><h2>Informações</h2>' +
      '<label>Nome do produto<input data-b="titulo" value="' + esc(ed.titulo) + '" maxlength="200"></label>' +
      '<div class="grade g2"><label>Categoria<select data-b="categoria_id"><option value="">Escolha…</option>' + cats.map(function (c) { return '<option value="' + c.id + '"' + (String(c.id) === String(ed.categoria_id) ? ' selected' : '') + '>' + esc(c.nome) + (c.ativo ? '' : ' (inativa)') + '</option>'; }).join('') + '</select></label>' +
      '<label>Marca<input data-b="marca" value="' + esc(ed.marca) + '" maxlength="80"></label></div>' +
      '<label>Resumo curto <small>aparece nos cartões e nos resultados do Google (até 400 letras)</small><textarea data-b="resumo" maxlength="400" style="min-height:70px">' + esc(ed.resumo) + '</textarea></label>' +
      '<label>Material, cor e acabamento <small>separe por vírgula. Ex.: Alumínio, Branco, Vidro liso</small><input data-b="materiais" data-t="chips" value="' + esc(ed.materiais.join(', ')) + '"></label>' +
      '<label>Endereço da página (slug)<input data-b="slug" id="inSlug" value="' + esc(ed.slug) + '" maxlength="120"><small id="dicaSlug">' + (ed.novo ? 'Criado automaticamente a partir do nome. Vira portasejanelasmarilandia.com.br/produtos/<b>' + esc(ed.slug || '…') + '</b>/' : 'Atenção: mudar o endereço de um produto que já está no Google faz o link antigo deixar de funcionar. Evite.') + '</small></label>' +
      '<div class="grade g2"><label class="chk"><input type="checkbox" data-b="ativo" data-t="chk"' + (ed.ativo ? ' checked' : '') + '> Produto ativo (aparece no site quando publicar)</label>' +
      '<label class="chk"><input type="checkbox" data-b="lancamento" data-t="chk"' + (ed.lancamento ? ' checked' : '') + '> Mostrar como lançamento</label>' +
      '<label class="chk"><input type="checkbox" id="chkEstoqueProd"' + (ed.variacoes.some(function (v) { return v.em_estoque; }) ? ' checked' : '') + '> Produto em estoque (desmarque para marcar TODAS as variações como esgotadas)</label></div>' +
      '<p class="dica">Produto ativo desmarcado = o produto sai do ar na próxima publicação (não é apagado). Produto esgotado = continua no site, mas sem estoque.</p></div>';
    h += '<div class="cartao sec"><div class="cab"><h2>Fotos</h2><span class="mudo">A primeira (★) é a principal. Arraste ou use as setas para reordenar.</span><span class="espaco"></span><label class="btn azul" style="cursor:pointer">+ Enviar fotos<input id="inFotos" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden></label></div><div id="listaFotos" class="fotos"></div></div>';
    h += '<div class="cartao sec"><div class="cab"><h2>Variações, preços e estoque</h2><span class="espaco"></span><button class="btn" id="addVar" type="button">+ Variação</button></div><p class="dica">Cada medida ou opção é uma variação. "Preço de" é opcional: preencha só se houver promoção (maior que o preço "por").</p><div id="listaVar"></div></div>';
    h += '<div class="cartao sec"><h2>Descrição detalhada</h2>' +
      '<label>Texto principal<textarea data-b="desc.intro" style="min-height:130px">' + esc(ed.desc.intro) + '</textarea></label>' +
      '<label>Medidas, material e características <small>uma por linha. Ex.: Medidas: 2,10 x 0,80 m</small><textarea data-b="desc.itens" data-t="lines">' + esc(ed.desc.itens.join('\n')) + '</textarea></label>' +
      '<label>O que vem no pedido<textarea data-b="desc.inclui" style="min-height:60px">' + esc(ed.desc.inclui) + '</textarea></label>' +
      '<div><div class="cab"><h3>Perguntas frequentes</h3><span class="espaco"></span><button class="btn peq" id="addFaq" type="button">+ Pergunta</button></div><div id="listaFaq" class="sec"></div></div>' +
      '<div><div class="cab"><h3>Blocos de texto (Onde usar, Material e cuidados…)</h3><span class="espaco"></span><button class="btn peq" id="addBloco" type="button">+ Bloco</button></div><div id="listaBlocos" class="sec"></div></div></div>';
    h += '<div class="barra"><button class="btn azul" id="btnSalvar" type="button">Salvar rascunho</button><span class="mudo" id="infoSalvar">Salvar não muda o site. Para ir ao ar, clique em Publicar.</span></div>';
    $('conteudo').innerHTML = h;
    desenharFotos(); desenharVars(); desenharPares('faq'); desenharPares('blocos');
    $('addVar').onclick = function () { ed.variacoes.push(novaVar(ed.codigo, ed.variacoes.length)); sujo = true; desenharVars(); };
    $('addFaq').onclick = function () { ed.desc.faq.push(['', '']); sujo = true; desenharPares('faq'); };
    $('addBloco').onclick = function () { ed.desc.blocos.push(['', '']); sujo = true; desenharPares('blocos'); };
    $('chkEstoqueProd').onchange = function () { var on = this.checked; ed.variacoes.forEach(function (v) { v.em_estoque = on; }); sujo = true; desenharVars(); };
    $('inFotos').onchange = enviarFotos;
    $('btnSalvar').onclick = salvarProduto;
  }

  // ligação campo -> estado (delegação de eventos)
  function definir(obj, caminho, v) {
    var k = caminho.split('.'), i;
    for (i = 0; i < k.length - 1; i++) obj = obj[k[i]];
    obj[k[k.length - 1]] = v;
  }
  document.addEventListener('input', function (ev) {
    var el = ev.target, b = el.dataset && el.dataset.b;
    if (!b || !ed || el.closest('#cfgForm')) return;
    var v = el.dataset.t === 'chk' ? el.checked : el.dataset.t === 'chips' ? el.value.split(',').map(function (s) { return s.trim(); }).filter(Boolean) : el.dataset.t === 'lines' ? el.value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean) : el.value;
    definir(ed, b, v); sujo = true;
    if (b === 'titulo' && ed.novo && !ed.slugTocado) { ed.slug = slugar(ed.titulo); $('inSlug').value = ed.slug; $('dicaSlug').innerHTML = 'Criado automaticamente. Vira portasejanelasmarilandia.com.br/produtos/<b>' + esc(ed.slug || '…') + '</b>/'; }
    if (b === 'slug') ed.slugTocado = true;
    var m = /^variacoes\.(\d+)\.nome$/.exec(b);
    if (m) { var a = ed.variacoes[+m[1]].atributos, ks = Object.keys(a); if (!ks.length) a.Tamanho = v; else if (ks.length === 1) a[ks[0]] = v; }
  });

  function desenharVars() {
    $('listaVar').innerHTML = ed.variacoes.map(function (v, i) {
      return '<div class="var"><label>Medida / opção<input data-b="variacoes.' + i + '.nome" value="' + esc(v.nome) + '" placeholder="ex.: 1,00x1,20" maxlength="80"></label>' +
        '<label>SKU<input data-b="variacoes.' + i + '.sku" value="' + esc(v.sku) + '"></label>' +
        '<label>Preço por (R$)<input data-b="variacoes.' + i + '.preco" inputmode="decimal" value="' + esc(v.preco) + '" placeholder="299,00"></label>' +
        '<label>Preço de (R$)<input data-b="variacoes.' + i + '.preco_de" inputmode="decimal" value="' + esc(v.preco_de) + '" placeholder="opcional"></label>' +
        '<label class="chk"><input type="checkbox" data-b="variacoes.' + i + '.em_estoque" data-t="chk"' + (v.em_estoque ? ' checked' : '') + '> Em estoque</label>' +
        '<div class="acoes"><button class="btn peq" type="button" data-dv="' + i + '" title="Duplicar">⧉</button><button class="btn peq verm" type="button" data-rv="' + i + '" title="Remover">✕</button></div></div>';
    }).join('');
    $('listaVar').querySelectorAll('[data-rv]').forEach(function (b) { b.onclick = function () { ed.variacoes.splice(+b.dataset.rv, 1); sujo = true; desenharVars(); }; });
    $('listaVar').querySelectorAll('[data-dv]').forEach(function (b) { b.onclick = function () {
      var o = ed.variacoes[+b.dataset.dv], c = JSON.parse(JSON.stringify(o)); c.id = null; c.sku = novaVar(ed.codigo, ed.variacoes.length).sku; c.nome = ''; c.atributos = {};
      ed.variacoes.splice(+b.dataset.dv + 1, 0, c); sujo = true; desenharVars(); }; });
  }
  function desenharPares(tipo) {
    var L = ed.desc[tipo], alvo = $(tipo === 'faq' ? 'listaFaq' : 'listaBlocos');
    alvo.innerHTML = L.map(function (p, i) {
      return '<div class="par"><label>' + (tipo === 'faq' ? 'Pergunta' : 'Título') + '<input data-b="desc.' + tipo + '.' + i + '.0" value="' + esc(p[0]) + '"></label>' +
        '<label>' + (tipo === 'faq' ? 'Resposta' : 'Texto') + '<textarea data-b="desc.' + tipo + '.' + i + '.1" style="min-height:70px">' + esc(p[1]) + '</textarea></label>' +
        '<div class="acoes"><button class="btn peq verm" type="button" data-rp="' + i + '">Remover</button></div></div>';
    }).join('') || '<p class="mudo">Nenhum item.</p>';
    alvo.querySelectorAll('[data-rp]').forEach(function (b) { b.onclick = function () { L.splice(+b.dataset.rp, 1); sujo = true; desenharPares(tipo); }; });
  }

  // fotos
  function desenharFotos() {
    var box = $('listaFotos'); if (!box) return;
    box.innerHTML = ed.fotos.map(function (f, i) {
      return '<div class="foto' + (i === 0 ? ' principal' : '') + '" draggable="true" data-i="' + i + '"><img alt="" src="' + esc(urlFoto(f)) + '">' +
        '<input data-b="fotos.' + i + '.legenda" value="' + esc(f.legenda) + '" placeholder="Legenda (opcional)" maxlength="200" aria-label="Legenda da foto ' + (i + 1) + '">' +
        '<div class="bts"><button class="btn peq" type="button" data-fa="principal" data-i="' + i + '" title="Tornar principal">★</button><button class="btn peq" type="button" data-fa="esq" data-i="' + i + '" title="Mover para trás">◀</button><button class="btn peq" type="button" data-fa="dir" data-i="' + i + '" title="Mover para frente">▶</button><button class="btn peq verm" type="button" data-fa="del" data-i="' + i + '" title="Remover">✕</button></div>' +
        (i === 0 ? '<span class="etq ok">Principal</span>' : '') + '</div>';
    }).join('') || '<p class="mudo">Nenhuma foto ainda. Produtos sem foto não podem ser publicados.</p>';
    box.querySelectorAll('[data-fa]').forEach(function (b) { b.onclick = function () {
      var i = +b.dataset.i, a = b.dataset.fa, F = ed.fotos;
      if (a === 'del') F.splice(i, 1);
      else if (a === 'principal') F.unshift(F.splice(i, 1)[0]);
      else { var j = a === 'esq' ? i - 1 : i + 1; if (j < 0 || j >= F.length) return; var t = F[i]; F[i] = F[j]; F[j] = t; }
      sujo = true; desenharFotos(); }; });
    var arrasto = null;
    box.querySelectorAll('.foto').forEach(function (el) {
      el.ondragstart = function (e) { arrasto = +el.dataset.i; el.classList.add('arrasta'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(arrasto)); } catch (x) { /* ok */ } };
      el.ondragend = function () { el.classList.remove('arrasta'); };
      el.ondragover = function (e) { e.preventDefault(); };
      el.ondrop = function (e) { e.preventDefault(); var para = +el.dataset.i; if (arrasto == null || arrasto === para) return; ed.fotos.splice(para, 0, ed.fotos.splice(arrasto, 1)[0]); arrasto = null; sujo = true; desenharFotos(); };
    });
  }
  async function reduzir(file) {
    try {
      var bmp = await createImageBitmap(file), max = 1600, k = Math.min(1, max / Math.max(bmp.width, bmp.height));
      var c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      var blob = await new Promise(function (ok) { c.toBlob(ok, 'image/webp', 0.85); });
      if (blob && blob.type === 'image/webp') return blob;
    } catch (e) { /* usa o arquivo original */ }
    return file;
  }
  async function enviarArquivo(file, pasta) {
    var blob = await reduzir(file), ext = blob.type === 'image/webp' ? 'webp' : (blob.type === 'image/png' ? 'png' : 'jpg');
    var caminho = pasta + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 7) + '.' + ext;
    await api('/storage/v1/object/fotos-produtos/' + caminho, { metodo: 'POST', corpo: blob, cab: { 'Content-Type': blob.type, 'x-upsert': 'false' } });
    return caminho;
  }
  async function enviarFotos(ev) {
    var arqs = Array.from(ev.target.files || []); ev.target.value = '';
    if (!arqs.length) return;
    toast('Enviando ' + arqs.length + ' foto(s)…');
    var ok = 0;
    for (var i = 0; i < arqs.length; i++) {
      try { var c = await enviarArquivo(arqs[i], 'produtos/' + ed.codigo); ed.fotos.push({ origem: 'storage', caminho: c, legenda: '' }); ok++; desenharFotos(); }
      catch (e) { toast('Falha em "' + arqs[i].name + '": ' + e.message, true); }
    }
    if (ok) { sujo = true; toast(ok + ' foto(s) enviada(s). Clique em Salvar rascunho para guardar.'); }
  }

  function validarProduto() {
    var e = [];
    if (ed.titulo.trim().length < 3) e.push('Digite o nome do produto.');
    if (!ed.categoria_id) e.push('Escolha a categoria.');
    if (!/^[a-z0-9-]{3,120}$/.test(ed.slug)) e.push('O endereço da página (slug) deve ter só letras minúsculas sem acento, números e hífen.');
    if (!ed.variacoes.length) e.push('Cadastre ao menos uma variação com preço.');
    var skus = {};
    ed.variacoes.forEach(function (v, i) {
      var n = 'Variação ' + (i + 1) + ': ';
      if (!v.nome.trim()) e.push(n + 'preencha a medida/opção.');
      var p = lerBRL(v.preco), d = lerBRL(v.preco_de);
      if (p == null || isNaN(p) || p <= 0) e.push(n + 'preço "por" inválido.');
      if (isNaN(d)) e.push(n + 'preço "de" inválido.'); else if (d != null && p != null && d <= p) e.push(n + 'o preço "de" deve ser maior que o preço "por" (ou deixe vazio).');
      if (v.sku.trim().length < 3) e.push(n + 'SKU muito curto.');
      if (skus[v.sku]) e.push(n + 'SKU repetido.'); skus[v.sku] = 1;
    });
    return e;
  }
  async function salvarProduto() {
    var erros = validarProduto();
    if (erros.length) { toast(erros[0] + (erros.length > 1 ? ' (+' + (erros.length - 1) + ' outros)' : ''), true); return; }
    if (!ed.novo && ed.slug !== ed.slugOriginal && !await confirmar('Mudar o endereço da página?', 'O link antigo (/produtos/' + ed.slugOriginal + '/) deixará de funcionar e pode derrubar a posição no Google. Só continue se tiver certeza.', 'Mudar endereço', true)) return;
    var b = $('btnSalvar'); b.disabled = true; b.textContent = 'Salvando…';
    try {
      var extra = Object.assign({}, ed.desc.extra || {});
      var descricao = Object.assign(extra, { intro: ed.desc.intro, itens: ed.desc.itens, inclui: ed.desc.inclui,
        faq: ed.desc.faq.filter(function (p) { return p[0].trim() && p[1].trim(); }), blocos: ed.desc.blocos.filter(function (p) { return p[0].trim() || p[1].trim(); }) });
      var corpo = { codigo: ed.codigo, slug: ed.slug, titulo: ed.titulo.trim(), categoria_id: Number(ed.categoria_id), marca: ed.marca.trim(), resumo: ed.resumo.trim(),
        materiais: ed.materiais, descricao: descricao, lancamento: ed.lancamento, ativo: ed.ativo, foto_card: ed.foto_card || null,
        variacoes: ed.variacoes.map(function (v) { return { id: v.id, sku: v.sku.trim(), nome: v.nome.trim(), atributos: v.atributos, preco: lerBRL(v.preco), preco_de: lerBRL(v.preco_de), em_estoque: v.em_estoque }; }),
        fotos: ed.fotos.map(function (f) { return { origem: f.origem, caminho: f.caminho, legenda: f.legenda.trim() }; }) };
      await rpc('salvar_produto', { p: corpo });
      sujo = false; mexeu(); toast('Rascunho salvo. O site ainda não mudou: clique em Publicar quando revisar.');
      if (ed.novo) { location.hash = '#/produto/' + ed.codigo; } else { telaProduto(ed.codigo); }
    } catch (e) { toast(e.message, true); b.disabled = false; b.textContent = 'Salvar rascunho'; }
  }

  // ---------- CATEGORIAS ----------
  async function telaCategorias() {
    var C = await categorias(true), P = await produtos();
    var qtd = {}; P.forEach(function (p) { qtd[p.categoria_id] = (qtd[p.categoria_id] || 0) + 1; });
    var h = '<div class="cab"><h1>Categorias</h1></div><div class="cartao sec"><p class="dica">Desativar uma categoria a esconde das listas do site na próxima publicação. Não é possível apagar uma categoria que tenha produtos.</p>';
    h += C.map(function (c) {
      return '<div class="par" data-cat="' + c.id + '"><div class="grade g3"><label>Nome<input data-k="nome" value="' + esc(c.nome) + '"></label><label>Endereço (slug)<input data-k="slug" value="' + esc(c.slug) + '"></label><label>Ordem<input data-k="ordem" type="number" value="' + c.ordem + '"></label></div>' +
        '<div class="acoes"><label class="chk"><input type="checkbox" data-k="ativo"' + (c.ativo ? ' checked' : '') + '> Ativa</label><span class="mudo">' + (qtd[c.id] || 0) + ' produtos</span><span class="espaco"></span><button class="btn peq azul" data-sv="' + c.id + '">Salvar</button>' + ((qtd[c.id] || 0) === 0 ? '<button class="btn peq verm" data-ex="' + c.id + '">Excluir</button>' : '') + '</div></div>';
    }).join('');
    h += '</div><div class="cartao sec"><h2>Nova categoria</h2><div class="grade g2"><label>Nome<input id="ncNome" placeholder="ex.: Portas pivotantes"></label><label>Ordem<input id="ncOrdem" type="number" value="' + (C.length) + '"></label></div><div><button class="btn azul" id="ncAdd">Adicionar categoria</button></div></div>';
    $('conteudo').innerHTML = h;
    $('conteudo').querySelectorAll('[data-sv]').forEach(function (b) { b.onclick = async function () {
      var box = $('conteudo').querySelector('[data-cat="' + b.dataset.sv + '"]'), g = function (k) { return box.querySelector('[data-k="' + k + '"]'); };
      try { await rest('categorias?id=eq.' + b.dataset.sv, { metodo: 'PATCH', corpo: { nome: g('nome').value.trim(), slug: g('slug').value.trim(), ordem: Number(g('ordem').value) || 0, ativo: g('ativo').checked } }); toast('Categoria salva.'); cache.categorias = null; mexeu(); } catch (e) { toast(e.message, true); } }; });
    $('conteudo').querySelectorAll('[data-ex]').forEach(function (b) { b.onclick = async function () {
      if (!await confirmar('Excluir categoria?', 'Ela não tem produtos. Isso não pode ser desfeito.', 'Excluir', true)) return;
      try { await rest('categorias?id=eq.' + b.dataset.ex, { metodo: 'DELETE' }); toast('Categoria excluída.'); mexeu(); telaCategorias(); } catch (e) { toast(e.message, true); } }; });
    $('ncAdd').onclick = async function () {
      var n = $('ncNome').value.trim(); if (n.length < 2) { toast('Digite o nome da categoria.', true); return; }
      try { await rest('categorias', { metodo: 'POST', corpo: { nome: n, slug: slugar(n), ordem: Number($('ncOrdem').value) || 0 } }); toast('Categoria criada.'); mexeu(); telaCategorias(); } catch (e) { toast(e.message, true); } };
  }

  // ---------- LOJA E BANNERS ----------
  async function telaLoja() {
    var r = await Promise.all([rest('configuracoes?id=eq.1&select=*'), rest('banners?select=*&order=ordem,id')]);
    cfgEd = r[0][0] || {}; banEd = r[1];
    var e = cfgEd.endereco || {}, rd = cfgEd.redes || {}, hs = cfgEd.horarios || [];
    cfgEd.horarios = hs.map(function (x) { return Object.assign({}, x); });
    var h = '<div class="cab"><h1>Loja e banners</h1></div><form id="cfgForm" class="cartao sec" onsubmit="return false"><h2>Contato e endereço</h2>' +
      '<div class="grade g2"><label>WhatsApp <small>só números, com 55 e DDD. Ex.: 5531972592933</small><input id="cWhats" inputmode="numeric" value="' + esc(cfgEd.whatsapp) + '"></label><label>Telefone fixo<input id="cTel" value="' + esc(cfgEd.telefone) + '"></label></div>' +
      '<label>E-mail<input id="cEmail" type="email" value="' + esc(cfgEd.email) + '"></label>' +
      '<div class="grade g2"><label>Rua e número<input id="cRua" value="' + esc(e.rua) + '"></label><label>Bairro<input id="cBairro" value="' + esc(e.bairro) + '"></label><label>Cidade<input id="cCidade" value="' + esc(e.cidade) + '"></label><label>UF<input id="cUf" maxlength="2" value="' + esc(e.uf) + '"></label><label>CEP<input id="cCep" value="' + esc(e.cep) + '"></label></div>' +
      '<h2>Horário de funcionamento</h2><div id="cHor" class="sec"></div><div><button class="btn peq" id="addHor" type="button">+ Faixa de horário</button></div>' +
      '<h2>Redes sociais <small class="mudo">(endereço completo, começando com https://)</small></h2><div class="grade g2">' +
      ['instagram', 'facebook', 'youtube', 'tiktok'].map(function (k) { return '<label>' + k.charAt(0).toUpperCase() + k.slice(1) + '<input data-rede="' + k + '" value="' + esc(rd[k]) + '"></label>'; }).join('') + '</div>' +
      '<h2>Vitrine</h2><div class="grade g2"><label>Título da vitrine<input id="cVit" value="' + esc(cfgEd.titulo_vitrine) + '"></label><label>Selo do banner <small>vazio esconde</small><input id="cSelo" value="' + esc(cfgEd.selo_hero) + '"></label><label>Parcelas no cartão <small>0 = não mostrar</small><input id="cParc" type="number" min="0" max="24" value="' + (cfgEd.parcelas || 0) + '"></label></div>' +
      '<div><button class="btn azul" id="salvarCfg" type="button">Salvar configurações</button></div></form>';
    h += '<div class="cartao sec"><div class="cab"><h2>Banners da página inicial</h2><span class="espaco"></span><button class="btn" id="addBan">+ Banner</button></div><div id="cBan" class="sec"></div></div>';
    $('conteudo').innerHTML = h;
    desenharHor(); desenharBan();
    $('addHor').onclick = function () { cfgEd.horarios.push({ dias: '', abre: '08:00', fecha: '18:00' }); desenharHor(); };
    $('salvarCfg').onclick = salvarCfg;
    $('addBan').onclick = async function () {
      try { await rest('banners', { metodo: 'POST', corpo: { titulo: 'Novo banner', ordem: banEd.length, ativo: false, origem: 'storage' } }); mexeu(); telaLoja(); } catch (e) { toast(e.message, true); } };
  }
  function desenharHor() {
    $('cHor').innerHTML = cfgEd.horarios.map(function (x, i) {
      return '<div class="grade g3"><label>Dias<input data-h="dias" data-i="' + i + '" value="' + esc(x.dias) + '" placeholder="Segunda a sexta"></label><label>Abre<input type="time" data-h="abre" data-i="' + i + '" value="' + esc(x.abre) + '"></label><label>Fecha<input type="time" data-h="fecha" data-i="' + i + '" value="' + esc(x.fecha) + '"></label><div class="acoes" style="align-items:end"><button class="btn peq verm" type="button" data-rh="' + i + '">Remover</button></div></div>';
    }).join('');
    $('cHor').querySelectorAll('[data-h]').forEach(function (inp) { inp.oninput = function () { cfgEd.horarios[+inp.dataset.i][inp.dataset.h] = inp.value; }; });
    $('cHor').querySelectorAll('[data-rh]').forEach(function (b) { b.onclick = function () { cfgEd.horarios.splice(+b.dataset.rh, 1); desenharHor(); }; });
  }
  async function salvarCfg() {
    var w = $('cWhats').value.replace(/\D/g, '');
    if (w && !/^[0-9]{12,13}$/.test(w)) { toast('O WhatsApp deve ter 12 ou 13 números, com 55 e DDD. Ex.: 5531972592933', true); return; }
    var redes = {}, bad = '';
    $('cfgForm').querySelectorAll('[data-rede]').forEach(function (i) { var v = i.value.trim(); if (v && !/^https:\/\//.test(v)) bad = i.dataset.rede; if (v) redes[i.dataset.rede] = v; });
    if (bad) { toast('O endereço de ' + bad + ' deve começar com https://', true); return; }
    var hor = cfgEd.horarios.filter(function (x) { return x.dias.trim(); });
    try {
      await rest('configuracoes?id=eq.1', { metodo: 'PATCH', corpo: { whatsapp: w, telefone: $('cTel').value.trim(), email: $('cEmail').value.trim(),
        endereco: { rua: $('cRua').value.trim(), bairro: $('cBairro').value.trim(), cidade: $('cCidade').value.trim(), uf: $('cUf').value.trim().toUpperCase(), cep: $('cCep').value.trim() },
        horarios: hor, redes: redes, titulo_vitrine: $('cVit').value.trim(), selo_hero: $('cSelo').value.trim(), parcelas: Number($('cParc').value) || 0 } });
      toast('Configurações salvas no rascunho.'); mexeu();
    } catch (e) { toast(e.message, true); }
  }
  function desenharBan() {
    var box = $('cBan');
    box.innerHTML = banEd.map(function (b, i) {
      var img = b.imagem ? '<img class="mini" style="width:120px;height:60px" alt="" src="' + esc(urlFoto({ origem: b.origem, caminho: b.imagem })) + '">' : '<span class="mudo">Sem imagem (usa o fundo padrão)</span>';
      return '<div class="par" data-b="' + b.id + '"><div class="grade g2"><label>Título<input data-k="titulo" value="' + esc(b.titulo) + '"></label><label>Subtítulo<input data-k="subtitulo" value="' + esc(b.subtitulo) + '"></label>' +
        '<label>Texto do botão<input data-k="botao_texto" value="' + esc(b.botao_texto) + '"></label><label>Link do botão <small>ex.: produtos/porta-laminada-preta/</small><input data-k="link" value="' + esc(b.link) + '"></label></div>' +
        '<div class="acoes">' + img + '<label class="btn peq" style="cursor:pointer">Trocar imagem<input type="file" accept="image/jpeg,image/png,image/webp" hidden data-img="' + b.id + '"></label>' + (b.imagem ? '<button class="btn peq" data-limpar="' + b.id + '">Tirar imagem</button>' : '') + '</div>' +
        '<div class="acoes"><label class="chk"><input type="checkbox" data-k="ativo"' + (b.ativo ? ' checked' : '') + '> Ativo</label><span class="espaco"></span><button class="btn peq" data-mv="-1" data-id="' + b.id + '"' + (i === 0 ? ' disabled' : '') + '>▲</button><button class="btn peq" data-mv="1" data-id="' + b.id + '"' + (i === banEd.length - 1 ? ' disabled' : '') + '>▼</button><button class="btn peq azul" data-sb="' + b.id + '">Salvar banner</button><button class="btn peq verm" data-xb="' + b.id + '">Excluir</button></div></div>';
    }).join('') || '<p class="mudo">Nenhum banner.</p>';
    var acha = function (id) { return banEd.find(function (x) { return String(x.id) === String(id); }); };
    var lerBox = function (id) { var bx = box.querySelector('[data-b="' + id + '"]'), g = function (k) { return bx.querySelector('[data-k="' + k + '"]'); };
      return { titulo: g('titulo').value.trim(), subtitulo: g('subtitulo').value.trim(), botao_texto: g('botao_texto').value.trim(), link: g('link').value.trim(), ativo: g('ativo').checked }; };
    box.querySelectorAll('[data-sb]').forEach(function (b) { b.onclick = async function () { try { await rest('banners?id=eq.' + b.dataset.sb, { metodo: 'PATCH', corpo: lerBox(b.dataset.sb) }); toast('Banner salvo.'); mexeu(); telaLoja(); } catch (e) { toast(e.message, true); } }; });
    box.querySelectorAll('[data-xb]').forEach(function (b) { b.onclick = async function () { if (!await confirmar('Excluir banner?', 'Isso não pode ser desfeito.', 'Excluir', true)) return; try { await rest('banners?id=eq.' + b.dataset.xb, { metodo: 'DELETE' }); mexeu(); telaLoja(); } catch (e) { toast(e.message, true); } }; });
    box.querySelectorAll('[data-limpar]').forEach(function (b) { b.onclick = async function () { try { await rest('banners?id=eq.' + b.dataset.limpar, { metodo: 'PATCH', corpo: { imagem: '', origem: 'storage' } }); mexeu(); telaLoja(); } catch (e) { toast(e.message, true); } }; });
    box.querySelectorAll('[data-img]').forEach(function (inp) { inp.onchange = async function () {
      var f = inp.files[0]; if (!f) return;
      try { var c = await enviarArquivo(f, 'banners'); await rest('banners?id=eq.' + inp.dataset.img, { metodo: 'PATCH', corpo: { imagem: c, origem: 'storage' } }); toast('Imagem do banner trocada.'); mexeu(); telaLoja(); } catch (e) { toast(e.message, true); } }; });
    box.querySelectorAll('[data-mv]').forEach(function (b) { b.onclick = async function () {
      var a = acha(b.dataset.id), j = banEd.indexOf(a) + Number(b.dataset.mv), o = banEd[j]; if (!o) return;
      try { await Promise.all([rest('banners?id=eq.' + a.id, { metodo: 'PATCH', corpo: { ordem: j } }), rest('banners?id=eq.' + o.id, { metodo: 'PATCH', corpo: { ordem: j - Number(b.dataset.mv) } })]); mexeu(); telaLoja(); } catch (e) { toast(e.message, true); } }; });
  }

  // ---------- PUBLICAÇÕES ----------
  async function telaPublicacoes() {
    var L = await rest('publicacoes?select=id,criado_em,observacao,status,detalhe&order=id.desc&limit=50');
    $('conteudo').innerHTML = '<div class="cab"><h1>Publicações</h1></div>' +
      (AUTOMACAO_LIGADA ? '<div class="aviso-caixa">Nesta fase, ao publicar, vão para o site os <b>preços, promoções, estoque (disponível/esgotado) e produtos desmarcados como inativos (saem do ar)</b> e o <b>WhatsApp, endereço e horários</b> da loja. Textos, fotos, produtos novos e banners ficam salvos aqui e entram nas próximas fases. O que não foi ao ar aparece nos detalhes de cada publicação.</div>' : '<div class="aviso-caixa">A atualização automática do site ainda não está ligada (Etapa 4). Por enquanto cada publicação fica registrada aqui como "Na fila", mas o site não muda.</div>') +
      '<div class="cartao"><table><thead><tr><th>#</th><th>Quando</th><th>Situação</th><th>Observação</th></tr></thead><tbody>' +
      (L.map(function (b) { return '<tr><td>' + b.id + '</td><td>' + dataBR(b.criado_em) + '</td><td>' + etqStatus(b.status) + '</td><td>' + esc(b.observacao) + (b.detalhe ? '<br><span class="mudo">' + esc(b.detalhe) + '</span>' : '') + '</td></tr>'; }).join('') || '<tr><td colspan="4" class="mudo">Nenhuma publicação ainda.</td></tr>') + '</tbody></table></div>';
  }
  async function publicar() {
    if (sujo && !await confirmar('Há alterações não salvas', 'Salve o rascunho antes de publicar, senão elas não vão para o site.', 'Publicar assim mesmo', true)) return;
    var P = await produtos(true), at = P.filter(function (p) { return p.ativo; });
    var semFoto = at.filter(function (p) { return !p.fotos.length; }), semVar = at.filter(function (p) { return !p.variacoes.length; });
    var pend = await rpc('ha_mudancas_pendentes');
    var h = '<h2>Publicar no site</h2>';
    if (!pend) h += '<p class="aviso-caixa">Não há alterações novas desde a última publicação. Você pode publicar de novo mesmo assim.</p>';
    h += '<p>Ao publicar, vão para o site os <b>preços, promoções, estoque (disponível/esgotado) e produtos desmarcados como inativos (saem do ar)</b> e o <b>WhatsApp, endereço e horários</b> da loja. O restante (textos, fotos, produtos novos ou removidos e banners) fica salvo aqui e entra nas próximas fases.</p>';
    if (semFoto.length || semVar.length) h += '<div class="aviso-caixa"><b>Não dá para publicar ainda:</b><br>' + semFoto.slice(0, 5).map(function (p) { return esc(p.titulo) + ' (sem foto)'; }).concat(semVar.slice(0, 5).map(function (p) { return esc(p.titulo) + ' (sem preço)'; })).join('<br>') + '</div>';
    h += '<label>Observação (opcional) <small>ex.: "reajuste de preços de dezembro"</small><input id="pObs" maxlength="300"></label>';
    h += '<div class="acoes"><button class="btn verde" id="pOk"' + (semFoto.length || semVar.length ? ' disabled' : '') + '>Publicar agora</button><button class="btn" id="pNao">Cancelar</button></div>';
    modal(h);
    $('pNao').onclick = fechar;
    $('pOk').onclick = async function () {
      $('pOk').disabled = true; $('pOk').textContent = 'Publicando…';
      try { var id = await rpc('publicar', { p_observacao: $('pObs').value.trim() }); fechar(); mexeu();
        toast(AUTOMACAO_LIGADA ? 'Publicação #' + id + ' enviada. Preços e promoções entram no site em alguns minutos; veja o andamento em Publicações.' : 'Publicação #' + id + ' registrada. A atualização automática do site será ligada na Etapa 4.');
        if (location.hash.indexOf('publicacoes') >= 0) rota(); }
      catch (e) { toast(e.message, true); $('pOk').disabled = false; $('pOk').textContent = 'Publicar agora'; }
    };
  }

  // ---------- entrada ----------
  async function iniciar() {
    $('entrar').hidden = true; $('app').hidden = false;
    try { await rpc('ha_mudancas_pendentes'); } catch (e) { /* mostra no carregamento da tela */ }
    atualizarSelo(); rota();
  }
  $('formLogin').onsubmit = async function (ev) {
    ev.preventDefault(); $('erroLogin').textContent = ''; $('btnEntrar').disabled = true;
    try {
      guardar(await pedir('/auth/v1/token?grant_type=password', { metodo: 'POST', corpo: { email: $('email').value.trim(), password: $('senha').value } }));
      $('senha').value = '';
      var ok = await rest('lojistas?select=user_id');
      if (!ok.length) { sair('Este e-mail não tem permissão de lojista.'); return; }
      iniciar();
    } catch (e) { $('erroLogin').textContent = /invalid|credentials/i.test(e.message) ? 'E-mail ou senha incorretos.' : e.message; }
    $('btnEntrar').disabled = false;
  };
  $('btnSair').onclick = async function () { if (sujo && !await confirmar('Sair sem salvar?', 'Há alterações não salvas.', 'Sair', true)) return; sujo = false; sair(''); };
  $('btnPublicar').onclick = publicar;
  $('modal').addEventListener('click', function (e) { if (e.target === $('modal')) fechar(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('modal').hidden) fechar(); });
  try { var s = JSON.parse(sessionStorage.getItem(CHAVE_SESSAO)); if (s && s.token) sessao = s; } catch (e) { /* sem sessão */ }
  if (sessao) iniciar(); else $('entrar').hidden = false;
})();
