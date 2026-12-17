/* Avaliações com estrelas e mural de perguntas. Só mostra o que a loja aprovou. */
(function () {
  'use strict';
  var api = window.MRL_API;
  var corpo = document.body;
  var idBlog = corpo.getAttribute('data-blog');
  /* os artigos usam data-produto="guia", por isso o blog tem prioridade */
  var idProduto = idBlog ? null : corpo.getAttribute('data-produto');
  if (!/^p[0-9]{3,4}$/.test(idProduto || '')) idProduto = null;
  var previa = /[?&]previa=1(&|$)/.test(location.search);
  if (!api || (!idProduto && !idBlog) || (!api.pronto && !previa)) return;

  var ligado = api.pronto;
  var pagina = idProduto ? 'produto:' + idProduto : 'blog:' + idBlog;
  var h1 = document.querySelector('main h1');
  var alvo = document.querySelector('main article:not(:has(.bn))'); /* cards de produto não recebem a caixa de avaliações */
  if (!h1 || !alvo) return;
  var local = h1.querySelector('.pp-local');
  var titulo = (local ? h1.textContent.replace(local.textContent, '') : h1.textContent).replace(/\s+/g, ' ').trim().slice(0, 200);
  var ZAP = 'https://wa.me/5531972592933?text=';

  function el(tag, attrs) {
    var n = document.createElement(tag), i, f;
    for (i in attrs || {}) {
      if (i === 'text') n.textContent = attrs[i]; else n.setAttribute(i, attrs[i]);
    }
    for (i = 2; i < arguments.length; i++) { f = arguments[i]; if (f) n.append(f); }
    return n;
  }
  function data(iso) {
    var d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  }
  function estrelas(nota) {
    var s = el('span', { 'class': 'av-estrelas', role: 'img', 'aria-label': String(nota).replace('.', ',') + ' de 5 estrelas' },
      el('span', { 'class': 'av-cheias', 'aria-hidden': 'true', text: '★★★★★' }));
    s.firstChild.style.width = (nota / 5 * 100) + '%';
    return s;
  }

  /* ---------- formulário ---------- */
  function formulario(tipo, rotulos) {
    var uid = 'av-' + tipo;
    var form = el('form', { 'class': 'av-form', novalidate: '' });
    var nome = el('input', { id: uid + '-nome', name: 'nome', maxlength: '60', autocomplete: 'given-name', required: '' });
    var texto = el('textarea', { id: uid + '-texto', name: 'texto', maxlength: '1000', rows: '3', required: '' });
    var mel = el('input', { name: 'site', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true', 'class': 'av-mel' });
    var botao = el('button', { type: 'submit', 'class': 'btn bg-grafite text-white', text: rotulos.botao });
    var aviso = el('div', { 'class': 'av-aviso', role: 'status', 'aria-live': 'polite' });
    var grupo = null, aberto = Date.now();
    if (tipo === 'avaliacao') {
      grupo = el('fieldset', { 'class': 'av-nota' }, el('legend', { text: 'Sua nota' }));
      var linha = el('div', { 'class': 'av-radios' });
      for (var n = 5; n >= 1; n--) {
        linha.append(el('input', { type: 'radio', name: 'nota', id: uid + '-n' + n, value: String(n) }),
          el('label', { 'for': uid + '-n' + n, title: n + (n > 1 ? ' estrelas' : ' estrela') },
            el('span', { 'aria-hidden': 'true', text: '★' }),
            el('span', { 'class': 'av-so-leitor', text: n + (n > 1 ? ' estrelas' : ' estrela') })));
      }
      grupo.append(linha);
    }
    form.append(
      grupo || '',
      el('label', { 'for': uid + '-nome', text: 'Seu nome' }), nome,
      el('label', { 'for': uid + '-texto', text: rotulos.campo }), texto, mel,
      el('p', { 'class': 'av-legal', text: 'Seu nome e seu texto ficam públicos depois que a loja aprovar. Não escreva telefone, endereço ou documentos.' }),
      botao, aviso);

    function avisar(msg, erro, pergunta) {
      aviso.textContent = '';
      aviso.className = 'av-aviso ' + (erro ? 'av-erro' : 'av-ok');
      aviso.append(el('p', { text: msg }));
      if (pergunta) {
        var m = 'Olá! Tenho uma ' + (idBlog ? 'dúvida sobre o artigo' : 'pergunta sobre o produto') + ' "' + titulo + '": ' +
          pergunta + '\n' + location.origin + location.pathname;
        aviso.append(el('p', { text: 'Quer resposta imediata? Envie a mesma pergunta pelo WhatsApp (opcional).' }),
          el('a', { 'class': 'btn bg-acao text-white', target: '_blank', rel: 'noopener', href: ZAP + encodeURIComponent(m), text: 'Perguntar pelo WhatsApp' }));
      }
    }
    if (!ligado) {
      botao.disabled = true;
      avisar('Prévia: o envio está desligado até as chaves do banco serem configuradas.', true);
    }
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (!ligado || botao.disabled) return;
      var v = { nome: nome.value.trim(), texto: texto.value.trim() };
      var marcada = form.querySelector('input[name="nota"]:checked');
      if (tipo === 'avaliacao' && !marcada) return avisar('Escolha uma nota de 1 a 5 estrelas.', true);
      if (v.nome.length < 2) { nome.focus(); return avisar('Escreva seu nome (pelo menos 2 letras).', true); }
      if (v.texto.length < 5) { texto.focus(); return avisar('Escreva um pouco mais (pelo menos 5 letras).', true); }
      if (mel.value) return avisar('Não foi possível enviar.', true);
      if (Date.now() - aberto < 3000) return avisar('Espere alguns segundos e envie de novo.', true);
      var ultimo = 0;
      try { ultimo = +localStorage.getItem('mrl_av_envio') || 0; } catch (e) { /* sem armazenamento */ }
      if (Date.now() - ultimo < 30000) return avisar('Você acabou de enviar uma mensagem. Aguarde 30 segundos.', true);
      botao.disabled = true;
      botao.textContent = 'Enviando…';
      api.pedir('/rest/v1/envios', {
        metodo: 'POST', prefer: 'return=minimal',
        corpo: { tipo: tipo, pagina: pagina, titulo: titulo, nome: v.nome, nota: marcada ? +marcada.value : null, texto: v.texto }
      }).then(function () {
        try { localStorage.setItem('mrl_av_envio', String(Date.now())); } catch (e) { /* sem armazenamento */ }
        form.reset();
        avisar(rotulos.recebido + ' Aparece nesta página depois que a loja aprovar.', false, tipo === 'pergunta' ? v.texto : null);
      }).catch(function (e) {
        avisar(e.message === 'envio_repetido' ? 'Essa mensagem já foi enviada e está em análise.' :
          'Não foi possível enviar agora. Tente de novo em alguns minutos.', true, tipo === 'pergunta' ? v.texto : null);
      }).finally(function () {
        botao.disabled = false;
        botao.textContent = rotulos.botao;
      });
    });
    return form;
  }

  /* ---------- listas ---------- */
  function resposta(item) {
    if (!item.resposta) return null;
    return el('div', { 'class': 'av-resposta' },
      el('p', {}, el('span', { 'class': 'av-selo', text: 'Resposta da Loja' }), el('span', { 'class': 'av-data', text: data(item.respondido_em) })),
      el('p', { 'class': 'av-texto', text: item.resposta }));
  }
  function cartao(item) {
    return el('li', { 'class': 'av-item' },
      el('p', { 'class': 'av-quem' }, item.nota ? estrelas(item.nota) : null,
        el('b', { text: item.nome }), el('span', { 'class': 'av-data', text: data(item.criado_em) })),
      el('p', { 'class': 'av-texto', text: item.texto }),
      resposta(item));
  }
  function lista(caixa, itens, vazio) {
    caixa.textContent = '';
    if (!itens.length) return caixa.append(el('p', { 'class': 'av-vazio', text: vazio }));
    var ul = el('ul', { 'class': 'av-lista' }), mostrados = 0;
    var mais = el('button', { type: 'button', 'class': 'btn border-2 border-grafite', text: 'Ver mais' });
    function proximos() {
      itens.slice(mostrados, mostrados + 10).forEach(function (i) { ul.append(cartao(i)); });
      mostrados += 10;
      mais.hidden = mostrados >= itens.length;
    }
    mais.addEventListener('click', proximos);
    caixa.append(ul, mais);
    proximos();
  }
  function secao(id, tituloSecao, intro, tipo, rotulos) {
    var itens = el('div', {}, el('p', { 'class': 'av-vazio', text: ligado ? 'Carregando…' : '' }));
    var s = el('section', { 'class': 'av-box', id: id, 'aria-labelledby': id + '-t' },
      el('h2', { id: id + '-t', text: tituloSecao }), el('p', { 'class': 'av-intro', text: intro }),
      formulario(tipo, rotulos), itens);
    return { no: s, itens: itens };
  }

  /* ---------- dados estruturados: só com avaliação real aprovada ---------- */
  function marcar(avaliacoes, media) {
    Array.prototype.forEach.call(document.querySelectorAll('script[type="application/ld+json"]'), function (s) {
      var j;
      try { j = JSON.parse(s.textContent); } catch (e) { return; }
      var prod = (j['@graph'] || [j]).filter(function (x) { return x['@type'] === 'Product'; })[0];
      if (!prod) return;
      if (avaliacoes.length) {
        delete prod.review;
        prod.aggregateRating = { '@type': 'AggregateRating', ratingValue: media.toFixed(1), reviewCount: avaliacoes.length, bestRating: 5, worstRating: 1 };
        prod.review = avaliacoes.slice(0, 10).map(function (a) {
          return {
            '@type': 'Review', author: { '@type': 'Person', name: a.nome }, datePublished: String(a.criado_em).slice(0, 10), reviewBody: a.texto,
            reviewRating: { '@type': 'Rating', ratingValue: a.nota, bestRating: 5, worstRating: 1 }
          };
        });
      }
      s.textContent = JSON.stringify(j);
    });
  }

  /* ---------- montagem ---------- */
  var resumo = null, avs = null, qa;
  var base = el('div', { 'class': 'av' });
  if (idProduto) {
    resumo = el('a', { 'class': 'av-resumo', href: '#av-avaliacoes' });
    resumo.hidden = ligado;
    if (!ligado) resumo.append(estrelas(0), el('span', { text: 'Seja o primeiro a avaliar' }));
    (document.querySelector('main .pp-nota') || h1).insertAdjacentElement('afterend', resumo);
    avs = secao('av-avaliacoes', 'Avaliações de Clientes', 'Já comprou este produto? Conte como foi.', 'avaliacao',
      { campo: 'Seu comentário', botao: 'Enviar avaliação', recebido: 'Recebemos sua avaliação, obrigado!' });
    qa = secao('av-perguntas', 'Perguntas e Respostas', 'Tire sua dúvida sobre este produto e veja o que outros já perguntaram.', 'pergunta',
      { campo: 'Sua pergunta', botao: 'Perguntar', recebido: 'Recebemos sua pergunta!' });
    base.append(avs.no, qa.no);
    var depois = alvo.querySelector(':scope > #fichaTecnica') || alvo.querySelector(':scope > .texto');
    if (depois) depois.insertAdjacentElement('afterend', base); else alvo.append(base);
  } else {
    qa = secao('av-comentarios', 'Dúvidas e Comentários sobre este Guia', 'Ficou com alguma dúvida ou quer comentar? Escreva abaixo.', 'pergunta',
      { campo: 'Sua dúvida ou comentário', botao: 'Enviar', recebido: 'Recebemos sua mensagem!' });
    base.append(qa.no);
    alvo.append(base);
  }
  if (/^#av-/.test(location.hash)) { var h = document.getElementById(location.hash.slice(1)); if (h) h.scrollIntoView(); }
  if (!ligado) return;

  api.pedir('/rest/v1/envios?select=tipo,nome,nota,texto,resposta,criado_em,respondido_em&status=eq.aprovado&pagina=eq.' +
    encodeURIComponent(pagina) + '&order=criado_em.desc&limit=1000').then(function (todos) {
    var perguntas = todos.filter(function (i) { return i.tipo === 'pergunta'; });
    lista(qa.itens, perguntas, idBlog ? 'Ainda não há comentários publicados.' : 'Ainda não há perguntas publicadas.');
    if (!avs) return;
    var notas = todos.filter(function (i) { return i.tipo === 'avaliacao' && i.nota >= 1 && i.nota <= 5; });
    var media = notas.reduce(function (s, i) { return s + i.nota; }, 0) / (notas.length || 1);
    media = Math.round(media * 10) / 10;
    var frase = notas.length ? media.toFixed(1).replace('.', ',') : '';
    resumo.textContent = '';
    if (notas.length) {
      resumo.append(el('b', { text: frase }), estrelas(media), el('span', { text: '(' + notas.length + (notas.length > 1 ? ' avaliações' : ' avaliação') + ')' }));
      var topo = el('p', { 'class': 'av-media' }, el('b', { text: frase }), estrelas(media),
        el('span', { text: 'Média de ' + notas.length + (notas.length > 1 ? ' avaliações' : ' avaliação') }));
      avs.no.insertBefore(topo, avs.no.querySelector('form'));
    } else {
      resumo.append(estrelas(0), el('span', { text: 'Seja o primeiro a avaliar' }));
    }
    resumo.hidden = false;
    lista(avs.itens, notas, 'Ainda não há avaliações publicadas. Seja o primeiro a avaliar.');
    marcar(notas, media);
  }).catch(function () {
    var msg = 'Não foi possível carregar as mensagens agora.';
    lista(qa.itens, [], msg);
    if (avs) lista(avs.itens, [], msg);
  });
})();
