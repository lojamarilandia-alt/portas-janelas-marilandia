/* ===== CONFIGURAÇÃO DA LOJA (edite aqui) ===== */

/* ===== CATÁLOGO (cada item traz resumo "r" e descrição "d") ===== */

const $ = s => document.querySelector(s), $$ = s => document.querySelectorAll(s);
const R = v => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const E = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const N = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const zap = t => `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(t)}`;
const ler = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const icones = () => window.lucide && lucide.createIcons();
const prod = f => P.find(p => p.f === f);
const achar = s => { for (const p of P) for (const v of p.v) if (v.s === s) return [p, v]; };
let carrinho = ler("mar6-car", []).filter(i => achar(i.s)), favs = ler("mar6-fav", []);
const menor = p => p.v.reduce((a, b) => b.p < a.p ? b : a);
const desc = v => v.o > v.p ? Math.round((1 - v.p / v.o) * 100) : 0;
const maiorDesc = p => Math.max(...p.v.map(desc));
const parcelamento = () => CONFIG.parcelas ? `ou em até ${CONFIG.parcelas}x no cartão*` : "Parcelamento Facilitado";

/* ===== CATEGORIAS (regras sobre o nome) ===== */
const tem = rx => p => rx.test(N(p.t));
const porta = p => /porta/.test(N(p.t)) && !/^(marco|alisar|filete)/.test(N(p.t));
const madeira = p => porta(p) && (p.c === "Portas de madeira" || /\bmadeira\b|angelim|tauari|mogno/.test(N(p.t)));
const aluminio = p => porta(p) && /aluminio|palheta/.test(N(p.t));
const aco = p => porta(p) && p.c === "Portas de aço";
const janela = p => /^(janela|vitro|basculante)/.test(N(p.t));
const acess = p => /^(marco|alisar|filete|fechadura|seteira)/.test(N(p.t));
const e = (a, rx) => p => a(p) && rx.test(N(p.t));
const GRADE = /(com|c\/) ?grade|grade (elo|central|total)/;
const MENU = [
  ["Portas de Madeira", madeira, [["Pivotantes", /pivotante/], ["Maciças", /macica/], ["Prontas", /pronta|kit/], ["Lisas", /lisa|prancheta/]]],
  ["Portas de Alumínio", aluminio, [["Lambril", /lambril/], ["Correr", /correr/], ["Palheta", /palheta/], ["Social", /social/]]],
  ["Portas de Aço", aco, [["Postigo", /postigo/], ["Quadriculada", /quadricul/], ["Veneziana", /venezian/]]],
  ["Janelas e Basculantes", janela, [["Alumínio", /aluminio/], ["Aço", /\baco\b/], ["Madeira", /madeira|eucalipto|angelim/], ["Com Grade", GRADE], ["Basculantes", /basculante/]]],
  ["Linha Color, Tintas e Acessórios", acess, [["Fechaduras", /fechadura/], ["Marcos e Batentes", /^marco/], ["Alisares", /alisar|filete/], ["Seteiras", /seteira/]]]
];
const PAGINAS_CAT = {"m0":"categorias/portas-de-madeira.html","m0-0":"categorias/portas-pivotantes.html","m2":"categorias/portas-de-aco-e-basculantes.html","m3-0":"categorias/janelas-de-aluminio.html","m3-4":"categorias/portas-de-aco-e-basculantes.html"};
const destino = k => PAGINAS_CAT[k] ? BASE + PAGINAS_CAT[k] : "#lista-" + k;
const FILTROS = {
  todos: ["Todos os produtos", () => true], ofertas: ["Ofertas Imperdíveis", p => maiorDesc(p) > 0],
  kits: ["Kits e Portas Prontas", tem(/kit porta|porta pronta/)], pivotantes: ["Portas Pivotantes", tem(/pivotante/)],
  grade: ["Janelas com Grade", e(janela, GRADE)], black: ["Linha Black & Color", tem(/preto|preta|black|mogno|amadeirado/)],
  basculantes: ["Basculantes", tem(/basculante/)], favoritos: ["Meus Favoritos", p => favs.includes(p.f)]
};
MENU.forEach(([n, f, subs], i) => { FILTROS["m" + i] = [n, f]; subs.forEach(([s, rx], j) => FILTROS[`m${i}-${j}`] = [`${n}: ${s}`, e(f, rx)]); });
const comItens = k => P.some(FILTROS[k][1]);

/* ===== C. CARD DE PRODUTO ===== */
const coracao = p => { const on = favs.includes(p.f); return `<button class="absolute right-2 top-2 cursor-pointer rounded-full bg-white px-2.5 py-1 text-xl leading-6 shadow ${on ? "text-urgente" : ""}" data-fav="${p.f}" aria-pressed="${on}" aria-label="Favoritar">${on ? "♥" : "♡"}</button>`; };
const tplLista = document.getElementById("tpl-lista");   // filtro e ordenação ficam fora da tela até serem usados
if (tplLista) document.getElementById("lista").append(tplLista.content);
const PRODUTO = document.body.dataset.produto || "";   // preenchido nas páginas de produto
function card(p) {
  const v = menor(p), varia = p.v.some(x => x.p !== v.p), d = desc(v), md = maiorDesc(p);
  return `<article data-abrir="${p.f}" class="cursor-pointer relative flex min-w-0 flex-col rounded-xl border-2 border-transparent bg-white p-3 transition hover:border-marca hover:shadow-lg">
  <div class="relative"><a href="${p.url}" data-modal="${p.f}" tabindex="-1"><img src="${p.k}" alt="${E(p.t)}" width="720" height="720" loading="lazy" decoding="async" class="aspect-square h-auto w-full rounded-lg object-cover"></a>${p.i.length > 1 ? `<span class="pointer-events-none absolute bottom-1 right-1 rounded-full bg-grafite/75 px-2 py-0.5 text-[10px] font-bold text-white">📷 ${p.i.length} imagens</span>` : ""}${p.il ? `<span class="pointer-events-none absolute bottom-1 left-1 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold">Foto ilustrativa</span>` : ""}</div>
  ${md ? `<span class="absolute left-3 top-3 rounded bg-urgente px-2 py-1 text-xs font-bold text-white">${d ? "" : "até "}${d || md}% OFF</span>` : ""}${coracao(p)}
  <h3 class="mt-2 text-sm font-bold leading-snug"><a href="${p.url}" data-modal="${p.f}" class="hover:underline">${E(p.t)}</a></h3>
  <p class="resumo mt-1.5 text-xs leading-5 text-zinc-600">${E(p.r)}</p>
  <p class="mt-2 text-[11px] font-semibold text-acao">✔ Qualidade Comprovada • Envio Seguro</p>
  <div class="mt-auto pt-3"><p class="h-5 text-xs text-zinc-500">${varia ? "A partir de" : d ? `<s>${R(v.o)}</s>` : ""}</p><p class="text-2xl font-extrabold">${R(v.p)}</p><p class="text-xs text-zinc-500">${parcelamento()}</p>
  <a href="#produto-${p.f}" class="btn mt-3 w-full bg-acao text-white hover:bg-grafite">Escolher Medida e Comprar</a><a href="${p.url}" class="mt-2 block text-center text-xs font-semibold underline">Ver página do produto</a></div></article>`;
}

/* ===== D. MODAL ===== */
let aberto = null, variante = null, fotoAtual = 0;
const AJUDA_LADO = '<details class="mt-2 text-xs"><summary class="cursor-pointer font-semibold underline">Como saber o lado certo?</summary><p class="mt-1 rounded-lg bg-claro p-3">Fique do lado em que a porta abre na sua direção (o lado em que você puxa). Se as dobradiças ficarem à <b>direita</b>, escolha Direita; se ficarem à <b>esquerda</b>, escolha Esquerda. Na dúvida, envie uma foto pelo WhatsApp antes de fechar o pedido.</p></details>';
function modal() {
  const p = aberto, v = variante, chaves = [...new Set(p.v.flatMap(x => Object.keys(x.a)))];
  const rel = P.filter(x => x.c === p.c && x !== p).slice(0, 4);
  $("#modal").innerHTML = `<div class="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-zinc-200 bg-white px-4 py-3"><p class="truncate text-xs text-zinc-500">${E(p.c)}</p><button data-fechar class="cursor-pointer text-sm font-bold">Fechar ✕</button></div>
  <article class="p-4 md:p-6"><div class="grid gap-6 md:grid-cols-2"><div class="min-w-0"><div class="relative"><div class="zoom rounded-xl border border-zinc-200 bg-white"><img src="${p.i[fotoAtual]}" alt="${E(p.t)}" loading="lazy" decoding="async" class="aspect-square w-full object-cover"></div>${coracao(p)}</div><p class="mt-1 min-h-4 text-xs text-zinc-500">${E(p.l[fotoAtual])}</p>${p.i.length > 1 ? `<div class="mt-2 grid grid-cols-5 gap-2">${p.i.map((u, i) => `<button class="pill min-w-0 !p-1" data-foto="${i}" aria-pressed="${i === fotoAtual}" aria-label="${E(p.l[i] || "Foto " + (i + 1))}"><img src="${u}" alt="" loading="lazy" decoding="async" class="aspect-square w-full object-cover"></button>`).join("")}</div>` : ""}</div>
  <div class="min-w-0"><h2 class="text-xl font-extrabold md:text-2xl">${E(p.t)}</h2><p class="mt-2 text-sm text-zinc-600">${E(p.r)}</p>
  ${chaves.map(k => `<fieldset class="mt-4"><legend class="mb-1.5 text-xs font-bold uppercase tracking-wide">${k === "Tamanho" ? "Medida" : k === "Lado" ? "Lado de abertura" : E(k)}: <span class="font-semibold text-zinc-500">${E(v.a[k])}</span></legend><div class="flex flex-wrap gap-2">${[...new Set(p.v.map(x => x.a[k]))].map(o => `<button class="pill" data-k="${E(k)}" data-o="${E(o)}" aria-pressed="${v.a[k] === o}">${E(o)}</button>`).join("")}</div></fieldset>${k === "Lado" ? AJUDA_LADO : ""}`).join("")}
  <div class="mt-4">${desc(v) ? `<s class="mr-2 text-sm text-zinc-400">${R(v.o)}</s><span class="rounded bg-urgente px-2 py-0.5 text-xs font-bold text-white">${desc(v)}% OFF</span>` : ""}<p class="text-4xl font-extrabold">${R(v.p)}</p><p class="text-sm text-zinc-500">${parcelamento()}</p></div>
  <button class="btn mt-4 w-full bg-acao text-base text-white hover:bg-grafite" data-comprar="${v.s}"><i data-lucide="shopping-cart" class="size-5"></i>Comprar</button>
  <a class="btn mt-2 w-full border-2 border-grafite" target="_blank" rel="noopener" href="${zap(`Olá! Tenho uma dúvida sobre ${p.t} (${v.n}) [${v.s}]`)}">Tirar dúvida pelo WhatsApp</a><a class="aviso-obra mt-3 block rounded-xl border border-zinc-300 border-l-4 border-l-marca bg-white p-3 text-xs leading-5 hover:bg-claro" target="_blank" rel="noopener" href="${zap(`Olá! Estou comprando para obra ou em quantidade e quero cotar um pacote com o produto: ${p.t}`)}">🏗️ <b>Comprando para obra ou em quantidade?</b> Condições especiais para construtores, engenheiros e empreiteiros. <span class="font-bold underline">Cotar pacote no WhatsApp →</span></a><div class="mt-3 rounded-xl border-2 border-marca bg-claro p-3 text-xs"><p><b>🏬 Retirada gratuita na loja física</b> (bairro Tirol, Belo Horizonte - MG)</p><p class="mt-1">🚚 Ou entrega por transportadora, com frete sob consulta</p></div><p class="mt-3 text-xs font-semibold text-acao">✔ Atendimento Especializado via WhatsApp • Envio Seguro • Qualidade Comprovada • Parcelamento Facilitado</p><p class="mt-2 text-xs text-zinc-500">Código ${E(v.s)}. Imagens ilustrativas.</p></div></div>
  <div class="texto mt-4 max-w-3xl text-sm"><h2>Sobre o produto</h2><p>${E(p.d.intro)}</p><h2>Diferenciais técnicos</h2><ul>${p.d.itens.map(x => { const i = x.indexOf(": "); return `<li><b>${E(x.slice(0, i))}:</b> ${E(x.slice(i + 2))}</li>`; }).join("")}</ul>${p.d.inclui ? `<h2>Itens inclusos</h2><p>${E(p.d.inclui)}</p>` : ""}<h2>Perguntas frequentes sobre este produto</h2>${p.d.faq.map(([q, a]) => `<details class="border-b border-zinc-200 py-2" open><summary class="cursor-pointer font-bold">${E(q)}</summary><p class="mt-1">${E(a)}</p></details>`).join("")}</div>
  <p class="mt-4"><a class="font-bold underline" href="${p.url}">Abrir a página completa deste produto</a></p><h2 class="mb-3 mt-8 text-lg font-extrabold">Produtos relacionados</h2><div class="grid grid-cols-2 gap-3 md:grid-cols-4">${rel.map(x => `<a href="${x.url}" data-modal="${x.f}" class="min-w-0 rounded-xl border-2 border-zinc-200 p-2 text-xs font-bold hover:border-marca"><img src="${x.k}" alt="" loading="lazy" decoding="async" class="aspect-square w-full rounded-lg object-cover">${E(x.t)}<span class="mt-1 block text-base">${R(menor(x).p)}</span></a>`).join("")}</div></article>`;
  icones();
}

/* ===== E. AMBIENTES ===== */
const AMBIENTES = [
  ["fachada", "Fachada & Sala de Estar Moderna", "A primeira impressão é a que fica: valorize seu imóvel com nossas Portas Pivotantes Maciças e em Alumínio.", "p070", 47, 52, "pivotantes", "Ver portas pivotantes"],
  ["cozinha", "Cozinha & Área Gourmet Iluminada", "Mais luz natural e ventilação sem abrir mão da segurança.", "p044", 56, 38, "m3", "Ver janelas"],
  ["banho", "Banheiro & Área de Serviço Prática", "Acabamento impecável resistente à umidade.", "p021", 58, 27, "basculantes", "Ver basculantes"]
];
/* ===== HERO 3D ===== */
// [foto de fundo, produto em destaque, título, texto, botão, destino]
const SLIDES = [
  ["sala", "p007", "Portas e Janelas em Belo Horizonte e Grande BH: Design, Segurança e Qualidade", "Atendimento presencial no Tirol (Barreiro - BH) e entregas rápidas em toda a Grande BH.", "Explorar Ofertas Agora →", "#lista-ofertas"],
  ["quarto", "p013", "Quartos com ventilação, privacidade e proteção", "Modelos com grade e venezianas em várias medidas.", "Ver janelas com grade →", "#lista-grade"],
  ["kit", "p003", "Kits prontos para adiantar a sua obra", "Compare os conjuntos e confirme os itens de cada um.", "Ver kits prontos →", "#lista-kits"]
];
let slide = 0, pausado = matchMedia("(prefers-reduced-motion: reduce)").matches, sobre = false;
function carrossel() {
  const [img, f, t, s, cta, h] = SLIDES[slide], p = prod(f), v = menor(p), tag = slide ? "h2" : "h1";
  $("#slides").innerHTML = `${slide ? `<h1 class="sr-only">${SLIDES[0][2]}</h1>` : ""}<img class="fundo" src="${AMB[img]}" alt=""><div class="veu"></div>
  <div class="wrap relative grid items-center gap-8 pb-20 pt-10 md:min-h-[500px] md:grid-cols-[1.3fr_1fr] [transform-style:preserve-3d]">
    <div class="z2 min-w-0 text-white">${CONFIG.seloHero ? `<span class="pulsa inline-block rounded-full bg-urgente px-4 py-1.5 text-xs font-extrabold tracking-wider">${CONFIG.seloHero}</span>` : ""}
      <${tag} class="mt-4 text-3xl font-extrabold leading-tight [text-shadow:0_4px_18px_rgb(0_0_0/.7)] ${t.length > 50 ? "md:text-4xl" : "md:text-5xl"}">${t}</${tag}><p class="mt-3 max-w-lg text-zinc-200">${s}</p>
      <a href="${h}" class="btn mt-6 border-b-4 border-yellow-600 bg-marca px-7 py-4 text-base text-grafite shadow-xl hover:brightness-105 active:translate-y-1 active:border-b-0">${cta}</a></div>
    <div class="z1 relative mx-auto w-full max-w-[300px] [transform-style:preserve-3d]">
      <div class="z3 absolute -left-3 -top-4 z-10 -rotate-6 rounded-xl border-b-4 border-red-900 bg-urgente px-4 py-2 text-center font-extrabold leading-tight text-white shadow-2xl">${maiorDesc(p) ? `ATÉ ${maiorDesc(p)}% OFF<span class="block text-[10px] font-semibold">neste produto</span>` : "OFERTA"}</div>
      <div class="flutua"><a href="#produto-${p.f}" class="vitrine3d block rounded-3xl p-4"><div class="rounded-2xl bg-white p-3"><img src="${p.i[0]}" alt="${E(p.t)}" class="mx-auto h-52 w-full object-contain drop-shadow-2xl"></div><p class="mt-3 line-clamp-2 text-sm font-bold text-white">${E(p.t)}</p><p class="mt-1 flex flex-wrap items-center gap-2 text-white"><span class="text-xs">${p.v.some(x => x.p !== v.p) ? "A partir de" : "Por"}</span><b class="text-2xl text-marca">${R(v.p)}</b></p></a></div>
    </div></div>`;
  $("#pontos").innerHTML = SLIDES.map((_, i) => `<button class="size-2.5 cursor-pointer self-center rounded-full ${i === slide ? "bg-marca" : "bg-white/50"}" data-ir="${i}" aria-label="Slide ${i + 1}" aria-current="${i === slide}"></button>`).join("");
  icones();
}
/* Inclinação 3D que acompanha o mouse (desligada no toque e com movimento reduzido) */
function inclinar(ev) {
  if (ev.pointerType !== "mouse" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const r = $("#carrossel").getBoundingClientRect(), x = (ev.clientX - r.left) / r.width - .5, y = (ev.clientY - r.top) / r.height - .5, c = $("#slides").style;
  c.setProperty("--ry", (x * 6) + "deg"); c.setProperty("--rx", (-y * 5) + "deg"); c.setProperty("--px", (-x * 28) + "px"); c.setProperty("--py", (-y * 18) + "px");
}

/* ===== G. PÁGINAS INSTITUCIONAIS ===== */
const CONTATO = "WhatsApp (31) 97259-2933 ou telefone (31) 2526-1508";
const PAGINAS = {
"quem-somos": ["Quem Somos", `<p>A <b>Portas e Janelas Marilândia</b> é uma loja de materiais de construção especializada em portas, janelas, basculantes, marcos, alisares e acessórios. Fica na R. Júlio Mesquita, 193 - Tirol, Belo Horizonte - MG, CEP 30692-460. Atendimento presencial no Tirol / Região do Barreiro (BH) e entregas rápidas em toda a Grande BH (Belo Horizonte, Contagem, Betim, Ibirité, Sarzedo, Igarapé e região).</p><h2>O que você encontra</h2><ul><li>Portas de madeira, alumínio e aço, incluindo modelos pivotantes e de correr.</li><li>Janelas e vitrôs de alumínio, aço e madeira, com e sem grade.</li><li>Basculantes, marcos, alisares e acessórios.</li></ul><h2>Nossos compromissos</h2><ul><li><b>Atendimento Especializado via WhatsApp:</b> ajuda para conferir medida, lado de abertura e itens inclusos antes de fechar o pedido.</li><li><b>Qualidade Comprovada:</b> informação clara sobre material, medida e acabamento de cada item.</li><li><b>Envio Seguro:</b> prazo e frete combinados antes do pagamento e conferência no recebimento.</li><li><b>Parcelamento Facilitado:</b> formas de pagamento e condições explicadas no atendimento.</li></ul><h2>Área de atendimento</h2><p>Atendimento presencial no Tirol / Região do Barreiro (BH) e entregas rápidas em toda a Grande BH (Belo Horizonte, Contagem, Betim, Ibirité, Sarzedo, Igarapé e região). Envios para outras regiões são sob consulta via WhatsApp. Há também retirada gratuita na loja física.</p><h2>Dados da empresa</h2><p>Portas e Janelas Marilândia Ltda<br>CNPJ 29.167.576/0001-20<br>R. Júlio Mesquita, 193 - Tirol, Belo Horizonte - MG, CEP 30692-460<br>${CONTATO}</p>`],
"privacidade": ["Política de Privacidade", `<p><small>Atualizada em 30/11/2026.</small></p><p>A Portas e Janelas Marilândia Ltda (CNPJ 29.167.576/0001-20), com endereço na R. Júlio Mesquita, 193 - Tirol, Belo Horizonte - MG, CEP 30692-460, é a controladora dos dados pessoais tratados nos atendimentos, conforme a Lei nº 13.709/2018 (LGPD).</p><h2>Quais dados tratamos e para quê</h2><ul><li><b>Orçamento e pedido:</b> nome, telefone, CEP e produtos escolhidos, enviados por você pelo WhatsApp ou telefone.</li><li><b>Pagamento, entrega e nota fiscal:</b> endereço e documento (CPF ou CNPJ), pedidos no atendimento quando necessários.</li><li><b>Pós-venda:</b> fotos e informações sobre o pedido, para trocas, devoluções e garantia.</li></ul><h2>Bases legais</h2><p>Execução de contrato e procedimentos preliminares, cumprimento de obrigação legal ou regulatória, exercício regular de direitos, legítimo interesse e, quando for o caso, seu consentimento.</p><h2>Com quem compartilhamos</h2><p>Transportadoras, instituições de pagamento, contabilidade e autoridades, apenas no necessário. Não vendemos dados pessoais. Conversas pelo WhatsApp também seguem a política desse serviço.</p><h2>O que fica no seu navegador</h2><p>Carrinho, favoritos, CEP e o último termo buscado ficam no armazenamento do seu navegador e podem ser apagados nas configurações dele. O site não usa cookies de publicidade.</p><h2>Medição de audiência (Google Analytics)</h2><p>Somente se você clicar em <b>Aceitar</b> no aviso de cookies, usamos o Google Analytics para entender o uso da loja: páginas visitadas, rolagem e cliques (como WhatsApp, Comprar e adicionar ao carrinho), dados do aparelho e do navegador e localização aproximada. Isso envolve cookies e o tratamento de dados pelo Google, inclusive fora do Brasil. A base legal é o seu consentimento. Recusar não afeta a compra, e você pode mudar a escolha a qualquer momento em <b>Preferências de cookies</b>, no rodapé.</p><h2>Serviços de terceiros</h2><p>A hospedagem do site (GitHub Pages), as fontes (Google Fonts) e os ícones (unpkg) recebem dados técnicos, como endereço IP e tipo de navegador. Alguns desses serviços podem processar dados fora do Brasil.</p><h2>Segurança e pagamento</h2><p>Este site não coleta nem armazena dados de cartão. O pagamento é combinado com a loja. Confirme cobranças pelo nosso número oficial.</p><h2>Por quanto tempo guardamos</h2><p>Pelo tempo necessário ao atendimento e ao cumprimento de prazos legais e fiscais.</p><h2>Seus direitos</h2><p>Você pode pedir confirmação do tratamento, acesso, correção, anonimização, bloqueio ou eliminação de dados desnecessários ou irregulares, portabilidade, informação sobre compartilhamento, eliminação de dados tratados com consentimento e revogação do consentimento (art. 18 da LGPD). Também pode peticionar à Autoridade Nacional de Proteção de Dados (ANPD).</p><h2>Como falar sobre seus dados</h2><p>Envie sua solicitação pelo ${CONTATO}. Podemos pedir informações para confirmar sua identidade.</p>`],
"trocas": ["Trocas e Devoluções", `<p><small>Atualizada em 29/11/2026.</small></p><p>Regras para compras de portas, janelas e materiais de construção. Nada aqui reduz os direitos previstos no Código de Defesa do Consumidor (CDC, Lei nº 8.078/1990).</p><h2>Arrependimento em 7 dias</h2><p>Em compras feitas fora da loja física, como pelo site, WhatsApp ou telefone, você pode desistir em até 7 dias corridos a contar do recebimento do produto, sem precisar justificar (art. 49 do CDC). Os valores pagos, inclusive o frete, são devolvidos, e a devolução do produto não tem custo para você. Você pode avisar pelo mesmo canal usado na compra, e a loja confirma o recebimento do pedido (Decreto nº 7.962/2013). Em pagamentos no cartão, a loja solicita o estorno à instituição responsável. Guarde o produto sem instalação, com os itens recebidos.</p><h2>Conferência na entrega</h2><ul><li>Verifique vidros, batentes, folhas, acabamento e ferragens.</li><li>Confira medida e lado de abertura com o pedido.</li><li>Se houver avaria, anote no comprovante, fotografe e avise a loja o quanto antes.</li><li>Evite instalar um item com problema aparente.</li></ul><h2>Garantia legal contra defeitos</h2><p>Para produtos duráveis, o prazo para reclamar de defeitos aparentes é de 90 dias a partir da entrega; em defeitos ocultos, o prazo começa quando o problema aparece (art. 26). A loja tem até 30 dias para corrigir o defeito. Depois disso, você escolhe entre a substituição do produto, a devolução do valor pago ou o abatimento proporcional do preço (art. 18). A análise considera as condições de instalação e conservação.</p><h2>Troca por medida ou modelo</h2><p>Fora do prazo de arrependimento e sem defeito, a troca depende de disponibilidade e é combinada com a loja. Por isso, confirme medida e lado antes de fechar o pedido.</p><h2>Como solicitar</h2><ol><li>Chame no WhatsApp (31) 97259-2933.</li><li>Informe nome, data da compra e número ou resumo do pedido.</li><li>Se houver problema, envie fotos do produto, da etiqueta e do detalhe.</li><li>Guarde o protocolo da conversa e aguarde a orientação sobre análise, coleta ou troca.</li></ol><p>Canais: ${CONTATO}. Endereço: R. Júlio Mesquita, 193 - Tirol, Belo Horizonte - MG, CEP 30692-460.</p>`],
"faq": ["Perguntas Frequentes", FAQ.map(([q, a]) => `<details class="border-b border-zinc-200 py-3"><summary class="cursor-pointer font-bold">${q}</summary><p class="mt-2">${a}</p></details>`).join("")]
};

/* ===== NAVEGAÇÃO (SPA por #endereço) ===== */
let vista = "#inicio", termo = "";
const TITULO = document.title;
const ver = id => ["home", "lista", "pagina"].forEach(x => $("#" + x).hidden = x !== id);
const VAZIAS = ["de", "da", "do", "e", "c", "com", "em", "para", "a", "o", "cm"];
function buscar(texto) {
  const todas = N(texto).split(/[^a-z0-9,]+/).filter(Boolean);
  const palavras = todas.filter(w => !VAZIAS.includes(w)).map(w => w.length > 3 ? w.replace(/s$/, "") : w);
  if (!palavras.length) return todas.length ? [] : [...P];
  const notas = P.map(p => { const alvo = N(p.t + " " + p.c); return [p, palavras.filter(w => alvo.includes(w)).length]; });
  const exatos = notas.filter(([, n]) => n === palavras.length);
  if (exatos.length) return exatos.map(([p]) => p);
  const melhor = Math.max(...notas.map(([, n]) => n));
  return melhor && melhor >= palavras.length / 2 ? notas.filter(([, n]) => n === melhor).map(([p]) => p) : [];
}
function listar() {
  const k = vista.startsWith("#lista-") ? vista.slice(7) : vista === "#favoritos" ? "favoritos" : "todos";
  const [nome, regra] = FILTROS[k] || FILTROS.todos;
  let l = vista === "#busca" ? buscar(termo) : P.filter(regra);
  const o = +$("#ordem").value; if (o) l.sort((a, b) => o * (menor(a).p - menor(b).p));
  const t = vista === "#busca" ? `Resultados para "${termo}"` : nome;
  $("#titulo").textContent = $("#trilha").textContent = t;
  $("#total").textContent = l.length + (l.length === 1 ? " produto" : " produtos");
  $("#grade").innerHTML = l.map(card).join("") || '<p class="col-span-full py-10 text-center">Nenhum produto encontrado. <a href="#lista-todos" class="underline">Ver todos</a></p>';
  const i = /^m(\d)/.exec(k);
  const chips = i ? ["m" + i[1], ...MENU[i[1]][2].map((_, j) => `m${i[1]}-${j}`)] : ["todos", "ofertas", ...MENU.map((_, j) => "m" + j)];
  $("#chips").innerHTML = chips.filter(comItens).map(c => `<a class="pill whitespace-nowrap ${c === k ? "!border-grafite !bg-marca" : ""}" href="#lista-${c}">${E(c.includes("-") ? FILTROS[c][0].split(": ")[1] : FILTROS[c][0])}</a>`).join("");
}
function rota() {
  const h = location.hash || "#inicio";
  if (h === "#busca" && !termo) { try { termo = sessionStorage.getItem("mar-busca") || ""; } catch (e) {} $("#q").value = termo; }
  $("#mega").hidden = true; $("#deptos").setAttribute("aria-expanded", false);
  if (h.startsWith("#produto-") && prod(h.slice(9))) {
    aberto = prod(h.slice(9)); variante = menor(aberto); fotoAtual = 0; modal();
    $("#gaveta").close(); if (!$("#modal").open) $("#modal").showModal(); $("#modal").scrollTop = 0;
    document.title = `${aberto.t} | Portas e Janelas Marilândia`; return;
  }
  if ($("#modal").open) { aberto = null; $("#modal").close(); }
  vista = h; document.title = TITULO;
  const chave = h.slice(1);
  if (PAGINAS[chave]) {
    const [t, c] = PAGINAS[chave]; ver("pagina"); document.title = `${t} | Portas e Janelas Marilândia`;
    $("#pagina").innerHTML = `<a href="#inicio" class="btn mb-4 bg-grafite text-white hover:bg-marca hover:text-grafite">← Voltar para a Loja</a><article class="texto mx-auto max-w-3xl rounded-2xl bg-white p-5 md:p-10"><h1 class="mb-4 border-b-4 border-marca pb-3 text-2xl font-extrabold md:text-3xl">${t}</h1>${c}</article>`; scrollTo({ top: 0, behavior: "instant" });
  } else if (h.startsWith("#lista-") || h === "#busca" || h === "#favoritos") { ver("lista"); listar(); scrollTo({ top: 0, behavior: "instant" }); }
  else { ver("home"); if (h === "#inicio") scrollTo({ top: 0, behavior: "instant" }); else document.getElementById(chave)?.scrollIntoView(); }
  icones();
}
function abrirProduto(f) {
  if (!PRODUTO) { if (location.hash === "#produto-" + f) rota(); else location.hash = "produto-" + f; return; }
  aberto = prod(f); variante = menor(aberto); fotoAtual = 0; modal();
  if (!$("#modal").open) $("#modal").showModal(); $("#modal").scrollTop = 0;
}
function fecharProduto() { // volta ao endereço da tela que estava aberta
  aberto = null; if (!PRODUTO) document.title = TITULO;
  if (location.hash.startsWith("#produto-")) { try { history.replaceState(null, "", vista); } catch (e) { location.hash = vista; } }
}

/* ===== CARRINHO ===== */
function pedido() {
  const total = carrinho.reduce((a, i) => a + achar(i.s)[1].p * i.q, 0);
  const t = ["Olá! Quero fazer um pedido:", ...carrinho.map(i => { const [p, v] = achar(i.s); return `• ${i.q}x ${p.t} (${v.n}) - ${R(v.p * i.q)} [${v.s}]`; }), `Subtotal: ${R(total)} (sem frete)`, `Nome: ${$("#nome").value || "-"}`, ...(retira() ? ["Recebimento: retirada gratuita na loja (R. Júlio Mesquita, 193 - Tirol, BH)"] : ["Recebimento: entrega por transportadora (frete sob consulta)", `CEP: ${$("#cep").value || "-"}`])].join("\n");
  $("#subtotal").textContent = R(total); $("#finalizar").href = zap(t); $("#texto").value = t; $("#copiar").textContent = "Copiar o pedido";
}
function retira() { return $('input[name="entrega"]:checked').value === "retirada"; }
function carro() {
  gravar("mar6-car", carrinho);
  $("#nCar").textContent = carrinho.reduce((a, i) => a + i.q, 0);
  $("#itens").innerHTML = carrinho.map((i, k) => { const [p, v] = achar(i.s); return `<div class="flex gap-3 border-b border-zinc-200 py-3"><img src="${p.i[0]}" alt="" loading="lazy" decoding="async" class="size-20 rounded-lg border object-contain"><div class="min-w-0 flex-1 text-sm"><b>${E(p.t)}</b><p class="text-xs text-zinc-500">${Object.entries(v.a).map(([a, b]) => E((a === "Tamanho" ? "Medida" : a) + ": " + b)).join(" • ") || "Modelo único"}</p><div class="mt-2 flex items-center gap-2"><button class="pill !py-1" data-q="${k}" data-d="-1" aria-label="Diminuir">−</button><span>${i.q}</span><button class="pill !py-1" data-q="${k}" data-d="1" aria-label="Aumentar">+</button><b class="ml-auto">${R(v.p * i.q)}</b></div><button class="mt-1 cursor-pointer text-xs underline" data-q="${k}" data-d="0">Remover</button></div></div>`; }).join("") || '<p class="py-10 text-center">Seu carrinho está vazio.</p>';
  $("#fechamento").hidden = $("#rodapeCar").hidden = !carrinho.length; pedido();
}
function definirCep(v) {
  v = v.replace(/\D/g, "").slice(0, 8).replace(/(\d{5})(\d)/, "$1-$2"); $("#cep").value = v;
  const ok = v.length === 9; if (ok) gravar("mar6-cep", v);
  pedido(); return v;
}
function aviso(titulo, corpo) { $("#info").innerHTML = `<h2 class="text-lg font-extrabold">${titulo}</h2><div class="mt-2 text-sm">${corpo}</div><button class="btn mt-4 bg-grafite text-white" data-fechar>Fechar</button>`; $("#info").showModal(); }
const INFO = {
  conta: ["Entrar / Cadastrar", "A área do cliente ainda não está disponível. Você pode comprar sem cadastro, pelo WhatsApp."],
  atendimento: ["Atendimento Especializado via WhatsApp", "Tire dúvidas sobre medida, lado de abertura, itens inclusos, parcelamento e envio no WhatsApp (31) 97259-2933."],
  rastreio: ["📦 Rastrear Pedido", '<label for="numPedido">Número do pedido ou nome usado na compra</label><input id="numPedido" class="mt-1 w-full rounded-lg border px-3 py-2"><button class="btn mt-3 w-full bg-marca" id="enviarRastreio">Preparar consulta</button><p class="mt-2 text-xs text-zinc-500" id="msgRastreio" aria-live="polite">O andamento é informado pela loja no WhatsApp.</p><a id="linkRastreio" class="btn mt-2 w-full bg-acao text-white" target="_blank" rel="noopener" hidden>Enviar pelo WhatsApp</a>'],
  guia: ["📏 Guia de Medidas", '<ol class="list-decimal space-y-2 pl-5"><li>Meça a <b>largura</b> do vão em cima, no meio e embaixo.</li><li>Meça a <b>altura</b> na esquerda, no centro e na direita.</li><li>Anote a <b>menor</b> medida de cada uma.</li><li>Meça a <b>espessura da parede</b> para escolher o marco.</li><li>Confirme com a loja a folga de instalação e se a medida anunciada é da folha ou do conjunto.</li></ol><p class="mt-3"><b>Lado de abertura:</b> em geral, olhando a porta pelo lado em que ela abre na sua direção, dobradiças à direita indicam abertura direita. Confirme com uma foto.</p>']
};

/* ===== EVENTOS ===== */
document.addEventListener("click", ev => {
  const lp = ev.target.closest("a[data-modal]");
  if (lp) {
    // Ctrl, Cmd, Shift ou outro botão: o navegador abre a página do produto normalmente
    if (ev.defaultPrevented || ev.button !== 0 || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
    ev.preventDefault(); abrirProduto(lp.dataset.modal); return;
  }
  // nas páginas de produto, os atalhos "#..." levam de volta à loja
  const ancora = PRODUTO && ev.target.closest('a[href^="#"]');
  if (ancora) { ev.preventDefault(); location.href = BASE + "index.html" + ancora.getAttribute("href"); return; }
  const c = ev.target.closest("[data-abrir]"); if (c && !ev.target.closest("button,a")) { location.hash = "produto-" + c.dataset.abrir; return; }
  const t = ev.target.closest("button,a"); if (!t) { if (!ev.target.closest("#mega")) $("#mega").hidden = true; return; } const d = t.dataset;
  if (t.id === "deptos") { $("#mega").hidden = !$("#mega").hidden; t.setAttribute("aria-expanded", !$("#mega").hidden); return; }
  // link para o mesmo endereço não dispara a navegação: trata aqui
  if (t.tagName === "A" && t.getAttribute("href")?.startsWith("#") && t.getAttribute("href") === location.hash) { ev.preventDefault(); rota(); }
  if (d.k) { const iguais = x => Object.keys(variante.a).filter(k => x.a[k] === variante.a[k]).length; variante = aberto.v.filter(x => x.a[d.k] === d.o).sort((a, b) => iguais(b) - iguais(a))[0]; const y = $("#modal").scrollTop; modal(); $("#modal").scrollTop = y; }
  if (d.foto) { fotoAtual = +d.foto; const y = $("#modal").scrollTop; modal(); $("#modal").scrollTop = y; }
  if (d.comprar) { const i = carrinho.find(i => i.s === d.comprar); i ? i.q++ : carrinho.push({ s: d.comprar, q: 1 }); carro(); if ($("#modal").open) { fecharProduto(); $("#modal").close(); } $("#gaveta").showModal(); }
  if (d.q !== undefined) { const i = carrinho[d.q]; i.q += +d.d; if (+d.d === 0 || i.q < 1) carrinho.splice(d.q, 1); carro(); }
  if (d.fav) { favs = favs.includes(d.fav) ? favs.filter(x => x !== d.fav) : [...favs, d.fav]; gravar("mar6-fav", favs); $("#nFav").textContent = favs.length; const on = favs.includes(d.fav); $$(`[data-fav="${d.fav}"]`).forEach(b => { b.textContent = on ? "♥" : "♡"; b.setAttribute("aria-pressed", on); b.classList.toggle("text-urgente", on); }); if (vista === "#favoritos") listar(); }
  if (d.slide) { slide = (slide + +d.slide + SLIDES.length) % SLIDES.length; carrossel(); }
  if (t.id === "pausa") { pausado = !pausado; t.setAttribute("aria-label", pausado ? "Retomar carrossel" : "Pausar carrossel"); t.innerHTML = `<i data-lucide="${pausado ? "play" : "pause"}" class="size-4"></i>`; icones(); }
  if (d.aba) abas(d.aba);
  if (d.pin) { const b = $("#balao-" + d.pin), abrir = b.hidden; $$(".balao").forEach(x => x.hidden = true); b.hidden = !abrir; $$(".pin").forEach(x => x.setAttribute("aria-expanded", abrir && x.dataset.pin === d.pin)); }
  if (d.ir) { slide = +d.ir; carrossel(); }
  if (t.id === "topo") scrollTo({ top: 0 });
  if (t.id === "enviarRastreio") { const n = $("#numPedido").value.trim(); if (!n) $("#msgRastreio").textContent = "Digite o número do pedido ou o nome usado na compra."; else { const a = $("#linkRastreio"); a.href = zap(`Olá! Quero saber o andamento do meu pedido: ${n}`); a.hidden = false; $("#msgRastreio").textContent = "Mensagem pronta. Toque no botão verde para enviar."; } }
  if (d.info) aviso(...INFO[d.info]);
  if (d.carrinho !== undefined) $("#gaveta").showModal();
  if (d.fechar !== undefined) { const dl = t.closest("dialog"); if (dl.id === "modal") fecharProduto(); dl.close(); }
});
$$("dialog").forEach(d => d.addEventListener("click", ev => { if (ev.target === d) { if (d.id === "modal") fecharProduto(); d.close(); } }));
$("#modal").addEventListener("cancel", fecharProduto);
addEventListener("keydown", ev => ev.key === "Escape" && ($("#mega").hidden = true));
$("#busca").onsubmit = ev => { ev.preventDefault(); termo = $("#q").value.trim();
  try { sessionStorage.setItem("mar-busca", termo); } catch (e) {}
  if (PRODUTO) { location.href = BASE + "index.html#busca"; return; }
  vista = "#busca"; if (location.hash === "#busca") rota(); else location.hash = "busca"; };
if (!PRODUTO) $("#ordem").onchange = () => { listar(); icones(); };
$("#cep").oninput = ev => definirCep(ev.target.value);
$("#nome").oninput = pedido;
$("#copiar").onclick = () => { const a = $("#texto"), falha = () => { a.hidden = false; a.select(); }; navigator.clipboard ? navigator.clipboard.writeText(a.value).then(() => $("#copiar").textContent = "Pedido copiado", falha) : falha(); };
if (!PRODUTO) addEventListener("hashchange", rota);

/* ===== MONTAGEM INICIAL ===== */
$$(".logo").forEach(a => { a.setAttribute("aria-label", "Portas e Janelas Marilândia, página inicial"); a.innerHTML = CONFIG.logoUrl ? `<img src="${CONFIG.logoUrl}" alt="Portas e Janelas Marilândia" width="399" height="105" class="h-11 w-auto rounded-lg sm:h-14">` : '<span class="inline-block rounded-lg bg-marca px-3 py-1.5 leading-none"><span class="block text-[10px] font-extrabold uppercase tracking-wider text-grafite">Portas e Janelas</span><span class="block text-xl font-extrabold text-red-700">Marilândia</span></span>'; });
$$("footer .logo img").forEach(i => { i.loading = "lazy"; i.decoding = "async"; });
$$(".zap").forEach(a => a.href = zap("Olá! Preciso de ajuda para escolher um produto."));
$("#chamadaTopo").href = zap("Olá! Quero um orçamento de portas e janelas.");
$("#ressalva").textContent = (CONFIG.parcelas ? `*Parcelamento em até ${CONFIG.parcelas}x no cartão: consulte juros e parcela mínima. ` : "") + "Preços, disponibilidade e frete são confirmados no pedido. Imagens de ambientes são ilustrativas.";
$("#mega").innerHTML = '<div class="wrap grid grid-cols-2 gap-5 py-5 md:grid-cols-5">' + MENU.map(([n, , subs], i) => `<div><a class="font-extrabold hover:underline" href="${destino("m" + i)}">${n}</a><ul class="mt-2 space-y-1.5 text-sm">${subs.map(([s], j) => comItens(`m${i}-${j}`) ? `<li><a class="hover:underline" href="${destino(`m${i}-${j}`)}">${s}</a></li>` : "").join("")}${i === 4 ? `<li><a class="hover:underline" target="_blank" rel="noopener" href="${zap("Olá! Quero consultar tintas e acessórios.")}">Tintas: consulte no WhatsApp</a></li>` : ""}</ul></div>`).join("") + "</div>";
const ABAS = [["Todos", "todos", ["p071", "p056", "p013", "p012", "p021", "p050", "p008", "p077"]], ["Portas de Madeira", "m0"], ["Portas de Alumínio", "m1"], ["Janelas", "m3"], ["Basculantes", "basculantes"]];
function abas(k) {
  const [, , fixos] = ABAS.find(a => a[1] === k);
  const novos = CONFIG.lancamentos.map(prod).filter(p => p && FILTROS[k][1](p));
  const base = fixos ? fixos.map(prod) : P.filter(FILTROS[k][1]);
  $("#vitrine").innerHTML = [...new Set([...novos, ...base])].slice(0, 8).map(card).join("");
  $("#abas").innerHTML = ABAS.map(([n, c]) => `<button class="pill whitespace-nowrap" data-aba="${c}" aria-pressed="${c === k}">${n}</button>`).join("");
  $("#verAba").href = "#lista-" + k; icones();
}
$$('input[name="entrega"]').forEach(r => { r.checked = r.value === (ler("mar6-entrega", "frete") === "retirada" ? "retirada" : "frete"); r.addEventListener("change", () => { gravar("mar6-entrega", r.value); $("#blocoCep").hidden = retira(); carro(); if (PRODUTO && prod(PRODUTO)) $("#cep").dispatchEvent(new Event("input")); }); });
$("#blocoCep").hidden = retira();
/* Avaliações reais (preencha DEPOIMENTOS em dados.js) */
if (DEPOIMENTOS.length) { $("#depoimentos").hidden = false; $("#depoimentos").innerHTML = DEPOIMENTOS.map(d => `<figure class="min-w-0 rounded-2xl bg-claro p-5"><blockquote class="text-sm">“${E(d.texto)}”</blockquote><figcaption class="mt-3 text-xs font-bold">${E(d.nome)} • ${E(d.cidade)}${d.origem ? ` • ${E(d.origem)}` : ""}</figcaption></figure>`).join(""); }
$("#nFav").textContent = favs.length; definirCep(ler("mar6-cep", "")); carro();
if (PRODUTO) { if (prod(PRODUTO)) paginaProduto(prod(PRODUTO)); } else {
const oferta = [...P].filter(p => porta(p) || janela(p)).sort((a, b) => maiorDesc(b) - maiorDesc(a));
$("#atalhos").innerHTML = [["zap", "Ofertas", `#produto-${oferta[0].f}`], ["star", "Destaques", "#lancamentos"], ["headset", "Atendimento Especializado", "atendimento"], ["door-open", "Portas Pivotantes", BASE + "categorias/portas-pivotantes.html"], ["shield-check", "Janelas c/ Grade", "#lista-grade"], ["package", "Kits Prontos", "#lista-kits"], ["palette", "Linha Black & Color", "#lista-black"], ["sparkles", "Inspire-se (Ambientes)", "#inspire"]].map(([i, n, a]) => { const c = 'class="flex min-w-0 cursor-pointer flex-col items-center gap-2 rounded-xl p-2 text-center text-[11px] font-bold hover:bg-claro md:text-xs"', in_ = `<span class="rounded-full bg-marca p-3"><i data-lucide="${i}" class="size-5"></i></span>${n}`; return a[0] === "#" || a.endsWith(".html") ? `<a href="${a}" ${c}>${in_}</a>` : `<button data-info="${a}" ${c}>${in_}</button>`; }).join("");
$("#ofertas").innerHTML = oferta.slice(0, 4).map(card).join("");
$("#ambientes").innerHTML = AMBIENTES.map(([img, t, s, f, x, y, filtro, cta]) => `<article class="flex min-w-0 flex-col overflow-hidden rounded-2xl bg-claro"><div class="relative"><img src="${AMB[img]}" alt="${t}" loading="lazy" decoding="async" class="aspect-[4/5] w-full ${img === "fachada" ? "object-contain" : "object-cover"}" style="background:#ebae4a"><button class="pin absolute z-10 flex size-10 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-marca text-2xl font-bold shadow-lg" style="left:${x}%;top:${y}%" data-pin="${f}" aria-expanded="false" aria-label="Ver preço de ${E(prod(f).t)}">+</button><div class="balao absolute inset-x-3 bottom-3 z-20 rounded-xl bg-white p-3 shadow-2xl" id="balao-${f}" hidden><button class="float-right cursor-pointer px-1 font-bold" data-pin="${f}" aria-label="Fechar">✕</button><p class="text-xs font-bold">${E(prod(f).t)}</p><p class="mt-1 text-xl font-extrabold"><span class="text-xs font-semibold text-zinc-500">${prod(f).v.length > 1 ? "A partir de " : ""}</span>${R(menor(prod(f)).p)}</p><a href="#produto-${f}" class="btn mt-2 w-full bg-acao py-2 text-white">Escolher Medida e Comprar</a></div></div><div class="flex flex-1 flex-col p-4"><h3 class="font-extrabold">${t}</h3><p class="mt-1 text-sm text-zinc-600">${s}</p><a href="#lista-${filtro}" class="mt-auto pt-3 text-sm font-bold underline">${cta}</a></div></article>`).join("");
$("#titLanc").textContent = CONFIG.tituloVitrine;
setInterval(() => { if (!pausado && !sobre && !$("#home").hidden && !$("dialog[open]") && !$("#carrossel").contains(document.activeElement)) { slide = (slide + 1) % SLIDES.length; carrossel(); } }, 7000);
$("#carrossel").onmouseenter = () => sobre = true; $("#carrossel").onmouseleave = () => sobre = false;
$("#carrossel").addEventListener("pointermove", inclinar);
$("#carrossel").addEventListener("pointerleave", () => ["--rx", "--ry", "--px", "--py"].forEach(v => $("#slides").style.removeProperty(v)));
carrossel(); abas("todos");
const pedido = (new URLSearchParams(location.search).get("busca") || "").trim().slice(0, 100);
if (pedido) { termo = pedido; $("#q").value = pedido; history.replaceState(null, "", location.pathname + "#busca"); }
rota();
}
icones();

/* ===== PÁGINA DE PRODUTO: medida, lado e pedido pelo WhatsApp ===== */
function paginaProduto(p) {
  let v = menor(p);
  const nome = k => k === "Tamanho" ? "Medida" : k === "Lado" ? "Lado de abertura" : k;
  const atualizar = () => {
    $$("[data-pk]").forEach(b => b.setAttribute("aria-pressed", v.a[b.dataset.pk] === b.dataset.po));
    $("#ppPreco").textContent = R(v.p);
    $("#ppAntes").textContent = desc(v) ? R(v.o) : ""; $("#ppOff").textContent = desc(v) ? desc(v) + "% OFF" : ""; $("#ppOff").hidden = !desc(v);
    $("#ppRotulo").textContent = "Preço da opção escolhida";
    $("#ppCodigo").textContent = v.s;
    $("#ppCarrinho").dataset.comprar = v.s;
    $("#ppZap").href = zap(["Olá! Quero comprar este produto:", `Produto: ${p.t}`, ...Object.entries(v.a).map(([k, x]) => `${nome(k)}: ${x}`), `Preço: ${R(v.p)} (sem frete)`, `Código: ${v.s}`, `Página: ${document.querySelector('link[rel="canonical"]').href}`, ...($("#cep").value && !retira() ? [`CEP: ${$("#cep").value}`] : []), ...(retira() ? ["Recebimento: retirada gratuita na loja (Tirol, BH)"] : [])].join("\n"));
  };
  $$("[data-pk]").forEach(b => b.onclick = () => {
    const iguais = x => Object.keys(v.a).filter(k => x.a[k] === v.a[k]).length;
    v = p.v.filter(x => x.a[b.dataset.pk] === b.dataset.po).sort((a, c) => iguais(c) - iguais(a))[0]; atualizar();
  });
  $$("[data-foto-pp]").forEach(b => b.onclick = () => {
    const n = +b.dataset.fotoPp; $("#ppFoto").src = p.i[n]; $("#ppLegenda").textContent = p.l[n];
    $$("[data-foto-pp]").forEach(x => x.setAttribute("aria-pressed", x === b));
  });
  $("#cep").addEventListener("input", atualizar);
  const f = document.querySelector(`[data-fav="${p.f}"]`), on = favs.includes(p.f);
  f.textContent = on ? "♥" : "♡"; f.setAttribute("aria-pressed", on); f.classList.toggle("text-urgente", on);
  atualizar();
}

/* Zoom suave da foto principal: acompanha o mouse */
document.addEventListener("pointermove", ev => {
  const z = ev.target.closest(".zoom"); if (!z) return;
  const r = z.getBoundingClientRect();
  z.style.setProperty("--ox", (ev.clientX - r.left) / r.width * 100 + "%"); z.style.setProperty("--oy", (ev.clientY - r.top) / r.height * 100 + "%");
});
