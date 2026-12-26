/*!
 * geo.js — Conteúdo dinâmico por localização (Belo Horizonte e Minas Gerais)
 * Sem dependências. Carregue com <script src="/assets/js/geo.js" defer></script>
 *
 * Ordem de decisão (cascata):
 *   1) Parâmetro de URL  ?local= | ?bairro= | ?cidade=   -> salvo no sessionStorage
 *   2) Valor já salvo na sessão
 *   2b) Lugar confirmado pela pessoa (GPS ou cidade digitada), guardado por 30 dias no aparelho; coordenadas nunca são guardadas
 *   3) Geolocalização por IP (ipwho.is, depois ipapi.co): em MG mostra a cidade; nos outros estados, o nome do estado
 *   4) Fallback: textos padrão do HTML; os selos de entrega viram "Envio para todo o Brasil"
 *
 * Marcação no HTML:
 *   <span data-geo="local">sua região</span>                       -> "Savassi"
 *   <span data-geo="frase-com-preposicao">na sua região</span>      -> "na Savassi" / "em Belo Horizonte"
 *   <span data-geo="preposicao">em</span>                           -> "na" / "no" / "em"
 * O texto escrito dentro da tag é o padrão (SEO e carregamento instantâneo).
 */
(function (root) {
  'use strict';

  var CONFIG = {
    params: ['local', 'bairro', 'cidade'],   // ordem de prioridade na URL
    storageKey: 'geo_local_v5',
    chaveCerta: 'geo_confirmado_v1',
    diasCerta: 30,
    timeoutMs: 4000,                          // limite de cada consulta por IP (4G do interior é lento)
    maxLen: 40,
    fadeMs: 180
  };

  /* ---------- Preposições ---------- */
  // Chave: nome sem acento e em minúsculas. Valor: preposição + artigo.
  // Quem não estiver aqui usa "em" (correto para cidades: em Contagem, em Betim...).
  var PREP = {
    'savassi': 'na', 'pampulha': 'na', 'serra': 'na', 'cidade nova': 'na',
    'lagoinha': 'na', 'floresta': 'na', 'liberdade': 'na', 'gloria': 'na',
    'centro': 'no', 'barreiro': 'no', 'buritis': 'no', 'sion': 'no',
    'belvedere': 'no', 'mangabeiras': 'no', 'castelo': 'no', 'gutierrez': 'no',
    'santo agostinho': 'no', 'santo antonio': 'no', 'anchieta': 'no',
    'cruzeiro': 'no', 'prado': 'no', 'luxemburgo': 'no', 'padre eustaquio': 'no',
    'jaragua': 'no', 'carmo': 'no', 'coracao eucaristico': 'no',
    'funcionarios': 'nos',
    'lourdes': 'em', 'santa tereza': 'em', 'venda nova': 'em', 'santa efigenia': 'em',
    'belo horizonte': 'em', 'contagem': 'em', 'betim': 'em', 'ibirite': 'em',
    'nova lima': 'em', 'santa luzia': 'em', 'ribeirao das neves': 'em',
    'sabara': 'em', 'vespasiano': 'em', 'sete lagoas': 'em', 'sarzedo': 'em',
    'uberlandia': 'em', 'juiz de fora': 'em'
  };

  // Grande BH: "Entrega rápida". Qualquer outra cidade de MG detectada por IP: entrega da própria loja.
  // Via URL (?local=) qualquer lugar é aceito, pois quem decide é o anúncio.
  var SERVED = {};
  ['belo horizonte','contagem','betim','nova lima','ibirite','ribeirao das neves','santa luzia','sabara',
   'vespasiano','lagoa santa','sete lagoas','sarzedo','mario campos','igarape','brumadinho','esmeraldas',
   'pedro leopoldo','caete','raposos','rio acima','sao jose da lapa','juatuba','mateus leme',
   'baldim','capim branco','confins','florestal','itaguara','itatiaiucu','jaboticatubas','matozinhos',
   'nova uniao','rio manso','sao joaquim de bicas','taquaracu de minas'
  ].forEach(function (k) { SERVED[k] = 1; });

  // Tipo de entrega do lugar aplicado: '' = rápida (Minas Gerais, veículos da loja),
  // 'uf' = outro estado (transportadora), 'url' = cidade vinda do ?cidade= que não é de MG
  var envio = '';
  var certo = false;   // true quando a própria pessoa confirmou o lugar (GPS ou digitando)

  // Outros estados: [nome, artigo]
  var UF = { AC: ['Acre', 'o'], AL: ['Alagoas', ''], AP: ['Amapá', 'o'], AM: ['Amazonas', 'o'], BA: ['Bahia', 'a'], CE: ['Ceará', 'o'], DF: ['Distrito Federal', 'o'], ES: ['Espírito Santo', 'o'], GO: ['Goiás', ''], MA: ['Maranhão', 'o'], MT: ['Mato Grosso', ''], MS: ['Mato Grosso do Sul', ''], PA: ['Pará', 'o'], PB: ['Paraíba', 'a'], PR: ['Paraná', 'o'], PE: ['Pernambuco', ''], PI: ['Piauí', 'o'], RJ: ['Rio de Janeiro', 'o'], RN: ['Rio Grande do Norte', 'o'], RS: ['Rio Grande do Sul', 'o'], RO: ['Rondônia', ''], RR: ['Roraima', ''], SC: ['Santa Catarina', ''], SP: ['São Paulo', ''], SE: ['Sergipe', ''], TO: ['Tocantins', 'o'] };
  function ufInfo(nome) { for (var k in UF) if (UF[k][0] === nome) return UF[k]; return null; }
  // "o Maranhão", "a Bahia", "Goiás", "Guanhães"
  function comArtigo(place) { var u = envio === 'uf' && ufInfo(place); return u && u[1] ? u[1] + ' ' + place : place; }
  // "do Maranhão", "da Bahia", "de Goiás", "de Guanhães"
  function comDe(place) { var u = envio === 'uf' && ufInfo(place); return 'd' + (u && u[1] ? u[1] : 'e') + ' ' + place; }

  // Todos os municípios de MG com a grafia certa (as APIs de IP às vezes devolvem sem acento)
  var CIDADES_MG = {};
  ("Abadia dos Dourados|Abaeté|Abre Campo|Acaiaca|Açucena|Água Boa|Água Comprida|Aguanil|Águas Formosas|Águas Vermelhas|Aimorés|Aiuruoca|Alagoa|Albertina|Além Paraíba|Alfenas|Alfredo Vasconcelos|Almenara|Alpercata|Alpinópolis|Alterosa|Alto Caparaó|Alto Jequitibá|Alto Rio Doce|Alvarenga|Alvinópolis|Alvorada de Minas|Amparo do Serra|Andradas|Andrelândia|Angelândia|Antônio Carlos|Antônio Dias|Antônio Prado de Minas|Araçaí|Aracitaba|Araçuaí|Araguari|Arantina|Araponga|Araporã|Arapuá|Araújos|Araxá|Arceburgo|Arcos|Areado|Argirita|Aricanduva|Arinos|Astolfo Dutra|Ataléia|Augusto de Lima|Baependi|Baldim|Bambuí|Bandeira|Bandeira do Sul|Barão de Cocais|Barão de Monte Alto|Barbacena|Barra Longa|Barroso|Bela Vista de Minas|Belmiro Braga|Belo Horizonte|Belo Oriente|Belo Vale|Berilo|Berizal|Bertópolis|Betim|Bias Fortes|Bicas|Biquinhas|Boa Esperança|Bocaina de Minas|Bocaiúva|Bom Despacho|Bom Jardim de Minas|Bom Jesus da Penha|Bom Jesus do Amparo|Bom Jesus do Galho|Bom Repouso|Bom Sucesso|Bonfim|Bonfinópolis de Minas|Bonito de Minas|Borda da Mata|Botelhos|Botumirim|Brás Pires|Brasilândia de Minas|Brasília de Minas|Brasópolis|Braúnas|Brumadinho|Bueno Brandão|Buenópolis|Bugre|Buritis|Buritizeiro|Cabeceira Grande|Cabo Verde|Cachoeira da Prata|Cachoeira de Minas|Cachoeira de Pajeú|Cachoeira Dourada|Caetanópolis|Caeté|Caiana|Cajuri|Caldas|Camacho|Camanducaia|Cambuí|Cambuquira|Campanário|Campanha|Campestre|Campina Verde|Campo Azul|Campo Belo|Campo do Meio|Campo Florido|Campos Altos|Campos Gerais|Cana Verde|Canaã|Canápolis|Candeias|Cantagalo|Caparaó|Capela Nova|Capelinha|Capetinga|Capim Branco|Capinópolis|Capitão Andrade|Capitão Enéas|Capitólio|Caputira|Caraí|Caranaíba|Carandaí|Carangola|Caratinga|Carbonita|Careaçu|Carlos Chagas|Carmésia|Carmo da Cachoeira|Carmo da Mata|Carmo de Minas|Carmo do Cajuru|Carmo do Paranaíba|Carmo do Rio Claro|Carmópolis de Minas|Carneirinho|Carrancas|Carvalhópolis|Carvalhos|Casa Grande|Cascalho Rico|Cássia|Cataguases|Catas Altas|Catas Altas da Noruega|Catuji|Catuti|Caxambu|Cedro do Abaeté|Central de Minas|Centralina|Chácara|Chalé|Chapada do Norte|Chapada Gaúcha|Chiador|Cipotânea|Claraval|Claro dos Poções|Cláudio|Coimbra|Coluna|Comendador Gomes|Comercinho|Conceição da Aparecida|Conceição da Barra de Minas|Conceição das Alagoas|Conceição das Pedras|Conceição de Ipanema|Conceição do Mato Dentro|Conceição do Pará|Conceição do Rio Verde|Conceição dos Ouros|Cônego Marinho|Confins|Congonhal|Congonhas|Congonhas do Norte|Conquista|Conselheiro Lafaiete|Conselheiro Pena|Consolação|Contagem|Coqueiral|Coração de Jesus|Cordisburgo|Cordislândia|Corinto|Coroaci|Coromandel|Coronel Fabriciano|Coronel Murta|Coronel Pacheco|Coronel Xavier Chaves|Córrego Danta|Córrego do Bom Jesus|Córrego Fundo|Córrego Novo|Couto de Magalhães de Minas|Crisólita|Cristais|Cristália|Cristiano Otoni|Cristina|Crucilândia|Cruzeiro da Fortaleza|Cruzília|Cuparaque|Curral de Dentro|Curvelo|Datas|Delfim Moreira|Delfinópolis|Delta|Descoberto|Desterro de Entre Rios|Desterro do Melo|Diamantina|Diogo de Vasconcelos|Dionísio|Divinésia|Divino|Divino das Laranjeiras|Divinolândia de Minas|Divinópolis|Divisa Alegre|Divisa Nova|Divisópolis|Dom Bosco|Dom Cavati|Dom Joaquim|Dom Silvério|Dom Viçoso|Dona Euzébia|Dores de Campos|Dores de Guanhães|Dores do Indaiá|Dores do Turvo|Doresópolis|Douradoquara|Durandé|Elói Mendes|Engenheiro Caldas|Engenheiro Navarro|Entre Folhas|Entre Rios de Minas|Ervália|Esmeraldas|Espera Feliz|Espinosa|Espírito Santo do Dourado|Estiva|Estrela Dalva|Estrela do Indaiá|Estrela do Sul|Eugenópolis|Ewbank da Câmara|Extrema|Fama|Faria Lemos|Felício dos Santos|Felisburgo|Felixlândia|Fernandes Tourinho|Ferros|Fervedouro|Florestal|Formiga|Formoso|Fortaleza de Minas|Fortuna de Minas|Francisco Badaró|Francisco Dumont|Francisco Sá|Franciscópolis|Frei Gaspar|Frei Inocêncio|Frei Lagonegro|Fronteira|Fronteira dos Vales|Fruta de Leite|Frutal|Funilândia|Galiléia|Gameleiras|Glaucilândia|Goiabeira|Goianá|Gonçalves|Gonzaga|Gouveia|Governador Valadares|Grão Mogol|Grupiara|Guanhães|Guapé|Guaraciaba|Guaraciama|Guaranésia|Guarani|Guarará|Guarda-Mor|Guaxupé|Guidoval|Guimarânia|Guiricema|Gurinhatã|Heliodora|Iapu|Ibertioga|Ibiá|Ibiaí|Ibiracatu|Ibiraci|Ibirité|Ibitiúra de Minas|Ibituruna|Icaraí de Minas|Igarapé|Igaratinga|Iguatama|Ijaci|Ilicínea|Imbé de Minas|Inconfidentes|Indaiabira|Indianópolis|Ingaí|Inhapim|Inhaúma|Inimutaba|Ipaba|Ipanema|Ipatinga|Ipiaçu|Ipuiúna|Iraí de Minas|Itabira|Itabirinha de Mantena|Itabirito|Itacambira|Itacarambi|Itaguara|Itaipé|Itajubá|Itamarandiba|Itamarati de Minas|Itambacuri|Itambé do Mato Dentro|Itamogi|Itamonte|Itanhandu|Itanhomi|Itaobim|Itapagipe|Itapecerica|Itapeva|Itatiaiuçu|Itaú de Minas|Itaúna|Itaverava|Itinga|Itueta|Ituiutaba|Itumirim|Iturama|Itutinga|Jaboticatubas|Jacinto|Jacuí|Jacutinga|Jaguaraçu|Jaíba|Jampruca|Janaúba|Januária|Japaraíba|Japonvar|Jeceaba|Jenipapo de Minas|Jequeri|Jequitaí|Jequitibá|Jequitinhonha|Jesuânia|Joaíma|Joanésia|João Monlevade|João Pinheiro|Joaquim Felício|Jordânia|José Gonçalves de Minas|José Raydan|Josenópolis|Juatuba|Juiz de Fora|Juramento|Juruaia|Juvenília|Ladainha|Lagamar|Lagoa da Prata|Lagoa dos Patos|Lagoa Dourada|Lagoa Formosa|Lagoa Grande|Lagoa Santa|Lajinha|Lambari|Lamim|Laranjal|Lassance|Lavras|Leandro Ferreira|Leme do Prado|Leopoldina|Liberdade|Lima Duarte|Limeira do Oeste|Lontra|Luisburgo|Luislândia|Luminárias|Luz|Machacalis|Machado|Madre de Deus de Minas|Malacacheta|Mamonas|Manga|Manhuaçu|Manhumirim|Mantena|Mar de Espanha|Maravilhas|Maria da Fé|Mariana|Marilac|Mário Campos|Maripá de Minas|Marliéria|Marmelópolis|Martinho Campos|Martins Soares|Mata Verde|Materlândia|Mateus Leme|Mathias Lobato|Matias Barbosa|Matias Cardoso|Matipó|Mato Verde|Matozinhos|Matutina|Medeiros|Medina|Mendes Pimentel|Mercês|Mesquita|Minas Novas|Minduri|Mirabela|Miradouro|Miraí|Miravânia|Moeda|Moema|Monjolos|Monsenhor Paulo|Montalvânia|Monte Alegre de Minas|Monte Azul|Monte Belo|Monte Carmelo|Monte Formoso|Monte Santo de Minas|Monte Sião|Montes Claros|Montezuma|Morada Nova de Minas|Morro da Garça|Morro do Pilar|Munhoz|Muriaé|Mutum|Muzambinho|Nacip Raydan|Nanuque|Naque|Natalândia|Natércia|Nazareno|Nepomuceno|Ninheira|Nova Belém|Nova Era|Nova Lima|Nova Módica|Nova Ponte|Nova Porteirinha|Nova Resende|Nova Serrana|Nova União|Novo Cruzeiro|Novo Oriente de Minas|Novorizonte|Olaria|Olhos-d'Água|Olímpio Noronha|Oliveira|Oliveira Fortes|Onça de Pitangui|Oratórios|Orizânia|Ouro Branco|Ouro Fino|Ouro Preto|Ouro Verde de Minas|Padre Carvalho|Padre Paraíso|Pai Pedro|Paineiras|Pains|Paiva|Palma|Palmópolis|Papagaios|Pará de Minas|Paracatu|Paraguaçu|Paraisópolis|Paraopeba|Passa Quatro|Passa Tempo|Passa-Vinte|Passabém|Passos|Patis|Patos de Minas|Patrocínio|Patrocínio do Muriaé|Paula Cândido|Paulistas|Pavão|Peçanha|Pedra Azul|Pedra Bonita|Pedra do Anta|Pedra do Indaiá|Pedra Dourada|Pedralva|Pedras de Maria da Cruz|Pedrinópolis|Pedro Leopoldo|Pedro Teixeira|Pequeri|Pequi|Perdigão|Perdizes|Perdões|Periquito|Pescador|Piau|Piedade de Caratinga|Piedade de Ponte Nova|Piedade do Rio Grande|Piedade dos Gerais|Pimenta|Pingo-d'Água|Pintópolis|Piracema|Pirajuba|Piranga|Piranguçu|Piranguinho|Pirapetinga|Pirapora|Piraúba|Pitangui|Piumhi|Planura|Poço Fundo|Poços de Caldas|Pocrane|Pompéu|Ponte Nova|Ponto Chique|Ponto dos Volantes|Porteirinha|Porto Firme|Poté|Pouso Alegre|Pouso Alto|Prados|Prata|Pratápolis|Pratinha|Presidente Bernardes|Presidente Juscelino|Presidente Kubitschek|Presidente Olegário|Prudente de Morais|Quartel Geral|Queluzito|Raposos|Raul Soares|Recreio|Reduto|Resende Costa|Resplendor|Ressaquinha|Riachinho|Riacho dos Machados|Ribeirão das Neves|Ribeirão Vermelho|Rio Acima|Rio Casca|Rio do Prado|Rio Doce|Rio Espera|Rio Manso|Rio Novo|Rio Paranaíba|Rio Pardo de Minas|Rio Piracicaba|Rio Pomba|Rio Preto|Rio Vermelho|Ritápolis|Rochedo de Minas|Rodeiro|Romaria|Rosário da Limeira|Rubelita|Rubim|Sabará|Sabinópolis|Sacramento|Salinas|Salto da Divisa|Santa Bárbara|Santa Bárbara do Leste|Santa Bárbara do Monte Verde|Santa Bárbara do Tugúrio|Santa Cruz de Minas|Santa Cruz de Salinas|Santa Cruz do Escalvado|Santa Efigênia de Minas|Santa Fé de Minas|Santa Helena de Minas|Santa Juliana|Santa Luzia|Santa Margarida|Santa Maria de Itabira|Santa Maria do Salto|Santa Maria do Suaçuí|Santa Rita de Caldas|Santa Rita de Ibitipoca|Santa Rita de Jacutinga|Santa Rita de Minas|Santa Rita do Itueto|Santa Rita do Sapucaí|Santa Rosa da Serra|Santa Vitória|Santana da Vargem|Santana de Cataguases|Santana de Pirapama|Santana do Deserto|Santana do Garambéu|Santana do Jacaré|Santana do Manhuaçu|Santana do Paraíso|Santana do Riacho|Santana dos Montes|Santo Antônio do Amparo|Santo Antônio do Aventureiro|Santo Antônio do Grama|Santo Antônio do Itambé|Santo Antônio do Jacinto|Santo Antônio do Monte|Santo Antônio do Retiro|Santo Antônio do Rio Abaixo|Santo Hipólito|Santos Dumont|São Bento Abade|São Brás do Suaçuí|São Domingos das Dores|São Domingos do Prata|São Félix de Minas|São Francisco|São Francisco de Paula|São Francisco de Sales|São Francisco do Glória|São Geraldo|São Geraldo da Piedade|São Geraldo do Baixio|São Gonçalo do Abaeté|São Gonçalo do Pará|São Gonçalo do Rio Abaixo|São Gonçalo do Rio Preto|São Gonçalo do Sapucaí|São Gotardo|São João Batista do Glória|São João da Lagoa|São João da Mata|São João da Ponte|São João das Missões|São João del Rei|São João do Manhuaçu|São João do Manteninha|São João do Oriente|São João do Pacuí|São João do Paraíso|São João Evangelista|São João Nepomuceno|São Joaquim de Bicas|São José da Barra|São José da Lapa|São José da Safira|São José da Varginha|São José do Alegre|São José do Divino|São José do Goiabal|São José do Jacuri|São José do Mantimento|São Lourenço|São Miguel do Anta|São Pedro da União|São Pedro do Suaçuí|São Pedro dos Ferros|São Romão|São Roque de Minas|São Sebastião da Bela Vista|São Sebastião da Vargem Alegre|São Sebastião do Anta|São Sebastião do Maranhão|São Sebastião do Oeste|São Sebastião do Paraíso|São Sebastião do Rio Preto|São Sebastião do Rio Verde|São Thomé das Letras|São Tiago|São Tomás de Aquino|São Vicente de Minas|Sapucaí-Mirim|Sardoá|Sarzedo|Sem-Peixe|Senador Amaral|Senador Cortes|Senador Firmino|Senador José Bento|Senador Modestino Gonçalves|Senhora de Oliveira|Senhora do Porto|Senhora dos Remédios|Sericita|Seritinga|Serra Azul de Minas|Serra da Saudade|Serra do Salitre|Serra dos Aimorés|Serrania|Serranópolis de Minas|Serranos|Serro|Sete Lagoas|Setubinha|Silveirânia|Silvianópolis|Simão Pereira|Simonésia|Sobrália|Soledade de Minas|Tabuleiro|Taiobeiras|Taparuba|Tapira|Tapiraí|Taquaraçu de Minas|Tarumirim|Teixeiras|Teófilo Otoni|Timóteo|Tiradentes|Tiros|Tocantins|Tocos do Moji|Toledo|Tombos|Três Corações|Três Marias|Três Pontas|Tumiritinga|Tupaciguara|Turmalina|Turvolândia|Ubá|Ubaí|Ubaporanga|Uberaba|Uberlândia|Umburatiba|Unaí|União de Minas|Uruana de Minas|Urucânia|Urucuia|Vargem Alegre|Vargem Bonita|Vargem Grande do Rio Pardo|Varginha|Varjão de Minas|Várzea da Palma|Varzelândia|Vazante|Verdelândia|Veredinha|Veríssimo|Vermelho Novo|Vespasiano|Viçosa|Vieiras|Virgem da Lapa|Virgínia|Virginópolis|Virgolândia|Visconde do Rio Branco|Volta Grande|Wenceslau Braz").split('|').forEach(function (n) { CIDADES_MG[normalizeKey(n)] = n; });

  var SMALL = { 'de': 1, 'da': 1, 'do': 1, 'das': 1, 'dos': 1, 'e': 1 };

  /* ---------- Funções puras (testáveis) ---------- */
  function normalizeKey(s) {
    return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase().replace(/\s+/g, ' ').trim();
  }

  // Limpa e formata: "santo  agostinho" -> "Santo Agostinho"; "ribeirão das neves" -> "Ribeirão das Neves".
  // Retorna '' se o valor for inválido (evita injetar lixo vindo da URL).
  function formatPlace(raw) {
    if (raw == null) return '';
    var s = String(raw).replace(/[+_]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!s || s.length > CONFIG.maxLen) return '';
    // só letras (inclui acentos), espaços, hífen, apóstrofo e ponto
    if (!/^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ .'\-]*$/.test(s)) return '';
    return s.toLowerCase().split(' ').map(function (w, i) {
      if (i > 0 && SMALL[w]) return w;
      return w.charAt(0).toUpperCase() + w.slice(1);
    }).join(' ');
  }

  function getPreposition(place) {
    return PREP[normalizeKey(place)] || 'em';
  }

  function withPreposition(place) {
    return getPreposition(place) + ' ' + place;
  }

  // "Entrega rápida [prep + local] e região (demais cidades da lista), ..." sem repetir o local.
  var CIDADES_ENTREGA = ['Belo Horizonte', 'Contagem', 'Betim', 'Ibirité', 'Sarzedo'];
  function entregaFrase(place) {
    var key = normalizeKey(place);
    if (envio) return 'Envio para ' + comArtigo(place);
    if (CIDADES_MG[key] && !SERVED[key]) return 'Entrega rápida em ' + place + ' e em toda Minas Gerais';
    var outras = CIDADES_ENTREGA.filter(function (c) { return normalizeKey(c) !== key; });
    var lista = outras.length > 1 ? outras.slice(0, -1).join(', ') + ' e ' + outras[outras.length - 1] : outras.join('');
    return 'Entrega rápida ' + withPreposition(place) + ' e região (' + lista + ')';
  }

  function readUrlPlace(search) {
    var q;
    try { q = new URLSearchParams(search || ''); } catch (e) { return ''; }
    for (var i = 0; i < CONFIG.params.length; i++) {
      var v = formatPlace(q.get(CONFIG.params[i]));
      if (v) return v;
    }
    return '';
  }

  // Aceita as respostas do ipwho.is e do ipapi.co. Devolve { p: lugar, e: tipo de entrega }
  function placeFromIpData(d) {
    var nada = { p: '', e: '' };
    if (!d || d.success === false || d.error) return nada;
    if (String(d.country_code || d.countryCode || '').toUpperCase() !== 'BR') return nada;
    var code = String(d.region_code || '').toUpperCase().replace(/^BR-/, '');
    var region = normalizeKey(d.region || '');
    if (code === 'MG' || region === 'minas gerais') {
      var c = formatPlace(d.city);
      return { p: c ? CIDADES_MG[normalizeKey(c)] || c : '', e: '' };
    }
    if (UF[code]) return { p: UF[code][0], e: 'uf' };
    for (var k in UF) if (normalizeKey(UF[k][0]) === region) return { p: UF[k][0], e: 'uf' };
    return nada;
  }

  /* ---------- Armazenamento ---------- */
  function store(place, src, tipo) {
    try { sessionStorage.setItem(CONFIG.storageKey, JSON.stringify({ p: place, s: src, e: tipo || '' })); } catch (e) {}
  }
  function storeCerto(place, tipo) {
    try { localStorage.setItem(CONFIG.chaveCerta, JSON.stringify({ p: place, e: tipo || '', t: Date.now() })); } catch (e) {}
  }
  function loadCerto() {
    try {
      var o = JSON.parse(localStorage.getItem(CONFIG.chaveCerta) || 'null');
      if (o && typeof o.p === 'string' && o.p && Date.now() - o.t < CONFIG.diasCerta * 864e5) return { p: o.p, e: o.e, certo: true };
    } catch (e) {}
    return null;
  }
  function load() {
    var c = loadCerto();
    if (c) return c;
    try {
      var o = JSON.parse(sessionStorage.getItem(CONFIG.storageKey) || 'null');
      if (o && typeof o.p === 'string') return o;
    } catch (e) {}
    return null;
  }

  /* ---------- Consulta por IP com timeout total ---------- */
  var ENDPOINTS = ['https://ipwho.is/', 'https://ipapi.co/json/'];

  function lookupByIp() {
    // ok = false: nenhuma consulta respondeu (não grava na sessão, tenta de novo na próxima página)
    var none = { ok: false, p: '', e: '' };
    if (typeof fetch !== 'function' || typeof AbortController === 'undefined') return Promise.resolve(none);
    function tryAt(i) {
      if (i >= ENDPOINTS.length) return Promise.resolve(none);
      var ctl = new AbortController();
      var timer = setTimeout(function () { ctl.abort(); }, CONFIG.timeoutMs);
      return fetch(ENDPOINTS[i], { signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
        .then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); })
        .then(function (d) {
          if (!d || d.success === false || d.error) throw new Error('sem dados');
          clearTimeout(timer);
          var l = placeFromIpData(d);
          return { ok: true, p: l.p, e: l.e };
        })
        .catch(function () { clearTimeout(timer); return tryAt(i + 1); });
    }
    return tryAt(0);
  }
  function setText(el, text, instant) {
    if (el.textContent === text) return;
    // o nome da cidade muda a quantidade de linhas: guarda a altura atual para a página não pular
    var bloco = el.closest && el.closest('h1,h2,h3,p');
    if (bloco && bloco.offsetHeight) bloco.style.minHeight = bloco.offsetHeight + 'px';
    if (instant) { el.textContent = text; return; }
    el.style.transition = 'opacity ' + CONFIG.fadeMs + 'ms ease';
    el.style.opacity = '0';
    setTimeout(function () {
      el.textContent = text;          // textContent: nunca interpreta HTML
      el.style.opacity = '1';
    }, CONFIG.fadeMs);
  }

  function apply(place, doc, instant) {
    doc = doc || document;
    if (certo) doc.documentElement.setAttribute('data-geo-certo', '1');
    else doc.documentElement.removeAttribute('data-geo-certo');
    var nodes = doc.querySelectorAll('[data-geo]');
    for (var i = 0; i < nodes.length; i++) {
      var kind = nodes[i].getAttribute('data-geo');
      if (kind === 'local') setText(nodes[i], comArtigo(place), instant);
      else if (kind === 'frase-com-preposicao') setText(nodes[i], envio === 'uf' ? 'com Envio para ' + comArtigo(place) : withPreposition(place), instant);
      else if (kind === 'entrega') setText(nodes[i], entregaFrase(place), instant);
      else if (kind === 'preposicao') setText(nodes[i], getPreposition(place), instant);
    }
    applyTopo(place, doc);
    if (doc.documentElement) {
      // definido antes de data-geo-local: quem observa a cidade já lê o tipo de entrega certo
      doc.documentElement.setAttribute('data-geo-envio', envio ? '1' : '0');
      doc.documentElement.setAttribute('data-geo-de', comDe(place));
      doc.documentElement.setAttribute('data-geo-local', place);
    }
  }

  // Faixa do topo, presente em todas as páginas
  function applyTopo(place, doc) {
    var texto = '📍 ' + (envio ? 'Envio para ' + comArtigo(place) : 'Entrega rápida ' + withPreposition(place));
    topo(texto, 'trocar', doc);
    var r = doc.querySelector('.rg-topo .rg-regiao');   // páginas de cidade
    if (r) setText(r, '📍 ' + place + ' ▾', true);
  }

  function topo(texto, acao, doc) {
    var p = doc.querySelector('.bg-grafite > .wrap > #chamadaTopo + p');
    if (!p) return;
    p.textContent = texto + ' ';
    var b = doc.createElement('button');
    b.type = 'button'; b.textContent = acao; b.setAttribute('aria-haspopup', 'dialog');
    b.style.cssText = 'cursor:pointer;text-decoration:underline;font-weight:700;padding:4px 2px;color:#ffd100';
    b.addEventListener('click', abrirPainel);
    p.appendChild(b);
  }

  /* ---------- Lugar exato: GPS (só quando a pessoa toca) ou cidade digitada ---------- */
  function confirmar(l) {
    envio = l.e; certo = true;
    storeCerto(l.p, l.e);
    apply(l.p, document, true);
  }
  function lugarDigitado(txt) {
    var c = formatPlace(txt), k = normalizeKey(c);
    if (!c) return null;
    if (CIDADES_MG[k]) return { p: CIDADES_MG[k], e: '' };
    for (var u in UF) if (normalizeKey(UF[u][0]) === k) return { p: UF[u][0], e: 'uf' };
    return { p: c, e: 'url' };
  }
  function buscarJson(url) {
    var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, 7000);
    return fetch(url, { signal: ctl.signal, credentials: 'omit' })
      .then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); })
      .then(function (d) { clearTimeout(t); return d; }, function (e) { clearTimeout(t); throw e; });
  }
  // Só aceita a resposta se o município de MG existir na lista (evita distrito ou bairro)
  function lugarValido(cidade, codigo) {
    var l = placeFromIpData({ country_code: 'BR', region_code: codigo, city: cidade });
    if (!l.p || (!l.e && !CIDADES_MG[normalizeKey(l.p)])) throw new Error('sem cidade');
    return l;
  }
  function cidadeDoGps(lat, lon) {
    // ~100 m de precisão: basta para a cidade e não expõe o endereço
    lat = lat.toFixed(3); lon = lon.toFixed(3);
    return buscarJson('https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=' + lat + '&longitude=' + lon + '&localityLanguage=pt')
      .then(function (d) {
        var adm = (d.localityInfo && d.localityInfo.administrative) || [];
        var m = adm.filter(function (x) { return x.adminLevel === 8; })[0];
        return lugarValido(m ? m.name : d.city, d.principalSubdivisionCode);
      })
      .catch(function () {
        return buscarJson('https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&accept-language=pt-BR&lat=' + lat + '&lon=' + lon)
          .then(function (d) {
            var a = d.address || {};
            return lugarValido(a.municipality || a.city || a.town || a.village, a['ISO3166-2-lvl4']);
          });
      });
  }
  function usarGps() {
    return new Promise(function (ok, erro) {
      if (!navigator.geolocation) { erro(new Error('gps')); return; }
      navigator.geolocation.getCurrentPosition(function (pos) {
        // computador sem GPS pode errar por dezenas de km: melhor pedir a cidade
        if (pos.coords.accuracy > 10000) { erro(new Error('impreciso')); return; }
        cidadeDoGps(pos.coords.latitude, pos.coords.longitude).then(ok, erro);
      }, function (e) { erro(new Error(e.code === 1 ? 'negado' : 'gps')); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 300000 });
    });
  }
  // auto = convite na entrada: cartão no alto, sem escurecer nem travar a página
  function abrirPainel(ev, auto) {
    if (ev) ev.preventDefault();
    var aberto = document.getElementById('geoPainel');
    if (aberto) { if (auto || !aberto.hasAttribute('data-auto')) return; aberto.remove(); }
    var antes = document.activeElement, d = document.createElement('div');
    d.id = 'geoPainel';
    d.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:16px';
    if (auto) {
      d.setAttribute('data-auto', '');
      d.style.cssText = 'position:fixed;top:12px;left:0;right:0;z-index:95;display:flex;justify-content:center;padding:0 12px;pointer-events:none';
    }
    d.innerHTML = '<div role="dialog"' + (auto ? '' : ' aria-modal="true"') + ' aria-labelledby="geoT" style="pointer-events:auto;box-shadow:0 12px 40px rgba(0,0,0,.35);background:#fff;color:#18181b;border-radius:16px;padding:20px;width:100%;max-width:340px;font-size:15px;line-height:1.4">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px"><b id="geoT" style="font-size:17px">Veja a entrega na sua cidade</b><button type="button" data-x aria-label="Fechar" style="cursor:pointer;font-size:24px;line-height:1;padding:4px 8px">×</button></div>' +
      '<button type="button" data-gps style="cursor:pointer;width:100%;background:#15803d;color:#fff;font-weight:700;border-radius:12px;padding:13px">📍 Usar minha localização</button>' +
      '<form style="display:flex;gap:8px;margin-top:12px"><input list="geoLista" aria-label="Sua cidade" placeholder="Ou digite sua cidade" autocomplete="off" maxlength="40" style="flex:1;min-width:0;border:1px solid #d4d4d8;border-radius:12px;padding:11px 12px;font-size:16px"><datalist id="geoLista"></datalist><button style="cursor:pointer;background:#18181b;color:#fff;font-weight:700;border-radius:12px;padding:0 16px">OK</button></form>' +
      '<p data-m role="status" style="margin-top:10px;font-size:13px;color:#52525b"></p></div>';
    var q = function (x) { return d.querySelector(x); }, msg = q('[data-m]'), gps = q('[data-gps]'), campo = q('input');
    Object.keys(CIDADES_MG).forEach(function (k) { var o = document.createElement('option'); o.value = CIDADES_MG[k]; q('datalist').appendChild(o); });
    function fechar() { d.remove(); document.removeEventListener('keydown', tecla); if (!auto && antes && antes.isConnected) antes.focus(); }
    function tecla(e) { if (e.key === 'Escape') { if (auto) dispensar(); fechar(); } }
    document.addEventListener('keydown', tecla);
    d.addEventListener('click', function (e) { if (e.target === d) fechar(); });
    q('[data-x]').addEventListener('click', function () { if (auto) dispensar(); fechar(); });
    gps.addEventListener('click', function () {
      gps.disabled = true; msg.textContent = 'Localizando...';
      usarGps().then(function (l) { confirmar(l); fechar(); }, function (e) {
        gps.disabled = false;
        msg.textContent = e.message === 'negado' ? 'A localização está bloqueada no navegador. Digite sua cidade.'
          : 'Não deu para achar o local exato. Digite sua cidade.';
        campo.focus();
      });
    });
    q('form').addEventListener('submit', function (e) {
      e.preventDefault();
      var l = lugarDigitado(campo.value);
      if (!l) { msg.textContent = 'Digite o nome da cidade.'; return; }
      confirmar(l); fechar();
    });
    document.body.appendChild(d);
    if (!auto) gps.focus();
  }
  // Convite na entrada: uma vez por visita; quem fecha no X só vê de novo depois de 7 dias
  var CHAVE_CONVITE = 'geo_convite_v1';
  function dispensar() { try { localStorage.setItem(CHAVE_CONVITE, String(Date.now())); } catch (e) {} }
  function convidar() {
    try {
      if (sessionStorage.getItem(CHAVE_CONVITE)) return;
      if (Date.now() - Number(localStorage.getItem(CHAVE_CONVITE) || 0) < 7 * 864e5) return;
    } catch (e) { return; }
    setTimeout(function () {
      if (certo || document.getElementById('geoPainel')) return;
      try { sessionStorage.setItem(CHAVE_CONVITE, '1'); } catch (e) {}
      abrirPainel(null, true);
    }, 1000);
  }
  // Quem já permitiu a localização antes: confere em silêncio; os demais recebem o convite
  function localizarOuConvidar() {
    if (!navigator.permissions || !navigator.permissions.query) { convidar(); return; }
    navigator.permissions.query({ name: 'geolocation' }).then(function (s) {
      if (s.state === 'granted') usarGps().then(confirmar, convidar);
      else convidar();
    }, convidar);
  }

  // Local desconhecido: os selos de entrega mostram "Envio para todo o Brasil"
  function applyDesconhecido() {
    topo('📍 Entrega na sua cidade?', 'informar', document);
    document.documentElement.setAttribute('data-geo-local', 'brasil');
  }
  function run() {
    var rg = document.querySelector('.rg-topo .rg-regiao');
    if (rg) rg.addEventListener('click', abrirPainel);
    // 1) URL
    var fromUrl = readUrlPlace(root.location && root.location.search);
    if (fromUrl) {
      var q = new URLSearchParams(root.location.search);
      var soCidade = !formatPlace(q.get('local')) && !formatPlace(q.get('bairro'));
      if (soCidade) fromUrl = CIDADES_MG[normalizeKey(fromUrl)] || fromUrl;
      envio = soCidade && !CIDADES_MG[normalizeKey(fromUrl)] ? 'url' : '';
      store(fromUrl, 'url', envio); apply(fromUrl); return;
    }
    // 2) Confirmado pela pessoa ou já visto na sessão
    var saved = load();
    certo = !!(saved && saved.certo);
    if (!certo) localizarOuConvidar();
    if (saved) { envio = saved.e || ''; if (saved.p) apply(saved.p); else applyDesconhecido(); return; }   // p vazio = já tentamos e não era cidade atendida
    // 3) IP
    lookupByIp().then(function (r) {
      if (certo) return;   // a pessoa confirmou enquanto o IP era consultado
      if (!r.ok) { applyDesconhecido(); return; }
      envio = r.e;
      store(r.p, 'ip', envio);
      if (r.p) apply(r.p); else applyDesconhecido();
    });
  }

  // Reaplica o lugar salvo sem animação (para conteúdo redesenhado por outros scripts, ex.: carrossel)
  function reapply() {
    var saved = load();
    if (saved) { envio = saved.e || ''; certo = !!saved.certo; }
    if (saved && saved.p) apply(saved.p, document, true);
  }

  var api = {
    formatPlace: formatPlace, getPreposition: getPreposition, withPreposition: withPreposition,
    readUrlPlace: readUrlPlace, entregaFrase: entregaFrase, placeFromIpData: placeFromIpData, apply: apply, reapply: reapply, run: run
  };
  root.GeoLocal = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;

  if (root.document) {
    if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', run);
    else run();
  }
})(typeof window !== 'undefined' ? window : globalThis);
