/* Painel de moderação. A proteção de verdade está nas regras do banco (supabase/instalar.sql):
   sem login de lojista, a API não entrega pendentes nem aceita alterações. */
(function () {
  'use strict';
  if (window.top !== window.self) { document.body.textContent = 'Abra o painel direto no navegador.'; return; }
  var api = window.MRL_API;
  function $(id) { return document.getElementById(id); }
  var sessao = null, itens = [], aba = 'pendente';
  var CHAVE = 'mrl_painel';

  function el(tag, attrs) {
    var n = document.createElement(tag), i;
    for (i in attrs || {}) { if (i === 'text') n.textContent = attrs[i]; else n.setAttribute(i, attrs[i]); }
    for (i = 2; i < arguments.length; i++) if (arguments[i]) n.append(arguments[i]);
    return n;
  }
  function avisar(m) { $('aviso').textContent = m || ''; }
  function guardar(s) {
    sessao = s;
    try { if (s) sessionStorage.setItem(CHAVE, JSON.stringify(s)); else sessionStorage.removeItem(CHAVE); } catch (e) { /* sem armazenamento */ }
  }
  function nova(d) { return { token: d.access_token, renovar: d.refresh_token, ate: Date.now() + (d.expires_in - 60) * 1000 }; }
  function sair(m) {
    guardar(null); itens = []; $('lista').textContent = '';
    $('painel').hidden = true; $('sair').hidden = true; $('entrar').hidden = false; avisar(m);
  }
  function chamar(caminho, op) {
    if (!sessao) return Promise.reject(new Error('sem_sessao'));
    var antes = Date.now() < sessao.ate ? Promise.resolve() :
      api.pedir('/auth/v1/token?grant_type=refresh_token', { metodo: 'POST', corpo: { refresh_token: sessao.renovar } })
        .then(function (d) { guardar(nova(d)); })
        .catch(function (e) { sair('Sua sessão terminou. Entre de novo.'); throw e; });
    return antes.then(function () {
      op = op || {}; op.token = sessao.token;
      return api.pedir(caminho, op).catch(function (e) {
        if (e.status === 401) sair('Sua sessão terminou. Entre de novo.');
        throw e;
      });
    });
  }

  function carregar() {
    avisar('Carregando…');
    var campos = 'select=id,tipo,pagina,titulo,nome,nota,texto,status,resposta,criado_em,respondido_em&limit=500';
    /* cada aba é buscada separadamente para os pendentes nunca ficarem de fora */
    return Promise.all(['pendente', 'aprovado', 'excluido'].map(function (s) {
      return chamar('/rest/v1/envios?' + campos + '&status=eq.' + s + '&order=criado_em.' + (s === 'pendente' ? 'asc' : 'desc'));
    })).then(function (r) {
      itens = r[0].concat(r[1], r[2]);
      avisar('');
      desenhar();
    }).catch(function () { if (sessao) avisar('Não foi possível carregar. Clique em Atualizar.'); });
  }

  function alterar(item, mudanca, cartao, feito) {
    cartao.querySelectorAll('button').forEach(function (b) { b.disabled = true; });
    var op = mudanca ? { metodo: 'PATCH', corpo: mudanca } : { metodo: 'DELETE' };
    op.prefer = 'return=representation';
    chamar('/rest/v1/envios?id=eq.' + encodeURIComponent(item.id), op).then(function (r) {
      if (!r || !r.length) throw new Error('nada_mudou');
      if (mudanca) Object.assign(item, r[0]); else itens.splice(itens.indexOf(item), 1);
      avisar(feito);
      desenhar();
    }).catch(function () {
      if (sessao) avisar('A alteração não foi feita. Clique em Atualizar e tente de novo.');
      cartao.querySelectorAll('button').forEach(function (b) { b.disabled = false; });
    });
  }

  function botao(rotulo, classe, acao) {
    var b = el('button', { type: 'button', 'class': classe || '', text: rotulo });
    b.addEventListener('click', function () { acao(b); });
    return b;
  }

  function cartao(item) {
    var li = el('li');
    var produto = item.pagina.indexOf('produto:') === 0;
    var link = produto ? '../index.html#produto-' + item.pagina.slice(8) : '../blog/' + item.pagina.slice(5) + '/';
    li.append(
      el('p', { 'class': 'meta' }, el('b', { text: (item.tipo === 'avaliacao' ? 'Avaliação' : produto ? 'Pergunta' : 'Comentário') + ' · ' + (produto ? 'Produto' : 'Blog') }),
        document.createTextNode(' · ' + new Date(item.criado_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }))),
      el('p', {}, el('a', { href: link, target: '_blank', rel: 'noopener', text: item.titulo })),
      el('p', {}, el('b', { text: item.nome }),
        item.nota ? el('span', { 'class': 'estrelas', text: ' ' + '★'.repeat(item.nota) + '☆'.repeat(5 - item.nota) + ' (' + item.nota + ' de 5)' }) : null),
      el('p', { 'class': 'texto', text: item.texto }));
    var acoes = el('div', { 'class': 'acoes' });
    if (item.status === 'excluido') {
      if (item.resposta) li.append(el('p', { 'class': 'meta texto', text: 'Resposta: ' + item.resposta }));
      acoes.append(
        botao('Restaurar para pendentes', '', function () { alterar(item, { status: 'pendente' }, li, 'Mensagem restaurada.'); }),
        botao('Apagar para sempre', 'perigo', function (b) {
          if (b.dataset.certeza) return alterar(item, null, li, 'Mensagem apagada.');
          b.dataset.certeza = '1'; b.textContent = 'Clique de novo para apagar (sem volta)';
        }));
    } else {
      var id = 'r-' + item.id;
      var campo = el('textarea', { id: id, rows: '3', maxlength: '2000' });
      campo.value = item.resposta || '';
      li.append(el('label', { 'for': id, text: 'Resposta da loja' }), campo);
      acoes.append(botao(item.status === 'pendente' ? 'Responder e publicar' : 'Salvar resposta', 'principal', function () {
        var r = campo.value.trim();
        if (!r && item.status === 'pendente') { campo.focus(); return avisar('Digite a resposta ou use o botão Aprovar.'); }
        alterar(item, { status: 'aprovado', resposta: r || null }, li, 'Salvo e publicado.');
      }));
      if (item.status === 'pendente') acoes.append(botao('Aprovar sem resposta', '', function () {
        if (campo.value.trim()) return avisar('Há uma resposta digitada: use "Responder e publicar" ou apague o texto.');
        alterar(item, { status: 'aprovado' }, li, 'Publicado.');
      }));
      acoes.append(botao('Excluir', 'perigo', function () { alterar(item, { status: 'excluido' }, li, 'Excluído. Dá para recuperar na aba Excluídos.'); }));
    }
    li.append(acoes);
    return li;
  }

  function desenhar() {
    document.querySelectorAll('#abas [data-aba]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.aba === aba));
      var n = itens.filter(function (i) { return i.status === b.dataset.aba; }).length;
      b.querySelector('b').textContent = '(' + n + (n >= 500 ? '+' : '') + ')';
    });
    var t = $('fTipo').value, o = $('fOrigem').value;
    var vis = itens.filter(function (i) { return i.status === aba && (!t || i.tipo === t) && (!o || i.pagina.indexOf(o) === 0); });
    /* preserva respostas ainda não salvas ao redesenhar */
    var rascunhos = {};
    $('lista').querySelectorAll('textarea').forEach(function (c) { if (c.value !== c.defaultValue) rascunhos[c.id] = c.value; });
    $('lista').textContent = '';
    if (!vis.length) $('lista').append(el('li', { 'class': 'vazio', text: 'Nada nesta lista.' }));
    vis.forEach(function (i) { $('lista').append(cartao(i)); });
    $('lista').querySelectorAll('textarea').forEach(function (c) {
      var item = itens.filter(function (i) { return 'r-' + i.id === c.id; })[0];
      if (rascunhos[c.id] !== undefined && rascunhos[c.id] !== (item.resposta || '')) c.value = rascunhos[c.id];
    });
  }

  function abrir() {
    return chamar('/rest/v1/lojistas?select=user_id').then(function (r) {
      if (!r.length) return sair('Este usuário não tem permissão de lojista. Veja o passo 2 do guia.');
      $('entrar').hidden = true; $('painel').hidden = false; $('sair').hidden = false;
      return carregar();
    }).catch(function () { if (sessao) sair('Não foi possível abrir o painel. Tente de novo.'); });
  }

  if (!api || !api.pronto) { $('semConfig').hidden = false; return; }
  $('entrar').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var b = ev.target.querySelector('button');
    b.disabled = true; avisar('Entrando…');
    api.pedir('/auth/v1/token?grant_type=password', { metodo: 'POST', corpo: { email: $('email').value.trim(), password: $('senha').value } })
      .then(function (d) { guardar(nova(d)); $('senha').value = ''; avisar(''); return abrir(); })
      .catch(function (e) { avisar(e.status === 400 || e.status === 401 ? 'E-mail ou senha incorretos.' : 'Não foi possível entrar. Verifique a internet e as chaves.'); })
      .finally(function () { b.disabled = false; });
  });
  $('sair').addEventListener('click', function () {
    chamar('/auth/v1/logout?scope=local', { metodo: 'POST' }).catch(function () { /* sai mesmo assim */ }).finally(function () { sair('Você saiu.'); });
  });
  $('abas').addEventListener('click', function (ev) {
    var b = ev.target.closest('button');
    if (!b) return;
    if (b.id === 'atualizar') return carregar();
    aba = b.dataset.aba; $('lista').textContent = ''; avisar(''); desenhar();
  });
  $('fTipo').addEventListener('change', desenhar);
  $('fOrigem').addEventListener('change', desenhar);
  try { sessao = JSON.parse(sessionStorage.getItem(CHAVE)); } catch (e) { sessao = null; }
  if (sessao) abrir(); else $('entrar').hidden = false;
})();
