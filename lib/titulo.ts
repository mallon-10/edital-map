import { PALAVRAS_COMUNS } from './palavrasComuns';
import { assunto, CAUDA, limparEspacos, OBRA, semAbertura, SIGLAS, textoLimpo, type Abertura, type TipoObjeto } from './texto';

/**
 * Título simplificado do edital, para a tela ("Aquisição de mobiliário escolar"). Sai do objeto oficial por regras, sem IA e
 * sem custo: tira a abertura burocrática, os números de processo e os complementos, e para num ponto natural da frase entre 4 e
 * 12 palavras. O objeto original não muda no banco e aparece inteiro na página do edital.
 * Nunca põe no título uma palavra que não está no objeto, fora os equivalentes de EQUIVALENTES e o verbo do tipo
 * (conferido por `tituloFiel`, em lib/titulo.test.ts e scripts/conferir-titulos.ts).
 */
export const MAX_PALAVRAS = 12;
const MIN_PALAVRAS = 4;

export type TituloEdital = { titulo: string; tipo: TipoObjeto | null };

const ESPECIALIZADA = String.raw`(?:\s+(?:especializad[oa]s?|credenciad[oa]s?|habilitad[oa]s?|capacitad[oa]s?|qualificad[oa]s?|legalmente|devidamente|interessad[oa]s?|prestador[ae]?s?|fornecedor[ae]?s?|do\s+ramo|no\s+ramo))*`;
const QUEM = String.raw`(?:(?:uma?\s+)?(?:pessoas?\s*(?:\(s\))?\s+(?:físicas?|jurídicas?)(?:\s*(?:e|ou|e\s*\/\s*ou|\/)\s*(?:físicas?|jurídicas?))?(?:\s+de\s+direito\s+(?:público|privado)(?:\s+(?:e|ou)\s+privado)?)?|empresas?(?:\(s\))?|instituiç(?:ão|ões)|entidades?|organizaç(?:ão|ões)|prestadores?|fornecedores?|profissiona(?:l|is)|interessad[oa]s?))`;
const ADIADA = String.raw`(?:(?:,?\s*(?:e\/ou|e|ou)?\s*)(?:futuras?|eventua(?:l|is)|poss[íi]ve(?:l|is)|parcelad[oa]s?|emergencia(?:l|is)|imediat[oa]s?|fracionad[oa]s?|gradua(?:l|is))(?:\(is\))?)+`;
const ATO = String.raw`(?=(?:a\s+|o\s+)?(?:${ADIADA}\s+)?(?:aquisi|compra|contrata|fornecimento|presta|execu|realiza|credencia|loca[çc]|registro))`;

/** Aberturas burocráticas além das de lib/texto.ts; aplicadas juntas, em sequência, até nada mudar. */
const EXTRAS: Abertura[] = [
  [/^(?:(?:o|a|este|esta)\s+)?(?:presente\s+)?[^,;:.]{0,60}?\btem\s+(?:por|como)\s+(?:objeto|objetivo|finalidade)\s*:?\s*(?:(?:a|o)\s+)?/iu, null],
  [/^(?:o|a|os|as|de|para|em|na|no|ao|à|ara)\s+(?!presente|referid|objet)(?=\p{L}{4,})/iu, null],
  [/^(?:RP|abertura|realização)\s+(?:para|de)\s+(?=(?:futuras?|eventua|aquisi|contrata|credencia))/iu, null],
  [/^(?:futuras?|eventua(?:l|is))\s+aquisiç(?:ão|ões)\s+(?:parceladas?\s+)?d[eoa]s?\s+/iu, 'Compra'],
  [/^(?:realizar|executar|prestar|prestarem|promover|atuar|atuarem|conceder|disponibilizar)(?:\s+(?:como|em|na|no))?\s+(?:(?:o|a|os|as)\s+)?(?:serviços?\s+(?:de\s+)?)?/iu, null],
  [/^(?:(?:edital\s+de\s+)?(?:chamamento|chamada)\s+públic[oa]|procedimento\s+auxiliar)\s*(?:,\s*)?(?:(?:para|com)\s+(?:os\s+)?fins\s+de|através\s+d[eo]|por\s+meio\s+d[eo]|visando(?:\s+(?:a|o|ao))?|objetivando(?:\s+(?:a|o))?|destinad[oa]\s+a[o]?|para(?:\s+(?:a|o))?|de|[-–:])\s+(?=credencia|contrata|sele[çc]|aquisi|fornec|presta)/iu, null],
  [/^credenciamento\s*,?\s+(?:para|visando|objetivando|com\s+vistas\s+à|destinad[oa]\s+à?)\s*(?:a\s+|o\s+)?(?:futura\s+e\s+eventual\s+|futura\s+|eventual\s+)?(?:contratação|prestação|execução|realização|fornecimento)\s+(?:d[eoa]s?\s+)?/iu, 'Credenciamento'],
  [/^(?:empresas?\s+)?(?:de\s+)?engenharia\s+(?:civil\s+)?especializadas?\s+(?:para|na|em)\s+(?:a\s+|o\s+)?(?:(?:futuras?|eventua(?:l|is)|e)\s+)*(?:execuç(?:ão|ões)\s+d[eao]s?\s+)?/iu, 'Serviço'],
  [/^(?:ramo\s+(?:da\s+|de\s+)?atividades?\s+(?:de\s+)?)/iu, null],
  [/^escolha\s+da\s+proposta\s+mais\s+vantajosa[^.]{0,120}?registro\s+de\s+preços?,?\s*/iu, null],
  [/^contratação\s+d[oe]s?\s+(?=serviços?\s)/iu, 'Serviço'],
  [/^obras?\s+(?:e\s+serviços\s+)?(?:(?:comu(?:m|ns)|civi(?:l|s))\s+)?(?:de\s+engenharia)\s*(?:[-–:,]|para(?:\s+(?:a|o)(?!\p{L}))?|destinad[oa]s?\s+(?:a|à|ao)(?!\p{L})|de(?!\p{L})|visando(?:\s+a(?!\p{L}))?|referentes?\s+(?:a|à|ao)(?!\p{L}))\s*(?:execução\s+(?:de|da|das|do)\s+)?/iu, 'Obra'],
  [/^serviços?\s+(?:comu(?:m|ns)\s+|especia(?:l|is)\s+)?de\s+engenharia\s*(?:[-–:,]|para(?:\s+(?:a|o|os|as)(?!\p{L}))?|destinad[oa]s?\s+(?:a|à|ao)(?!\p{L})|visando(?:\s+a(?!\p{L}))?|referentes?\s+(?:a|à|ao)(?!\p{L}))\s*(?:execução\s+(?:de|da|das|do)\s+)?/iu, 'Serviço'],
  [/^serviços?\s+de\s+(?=serviços?)/iu, 'Serviço'],
  [/^\d+(?:\.\d+)*\.?\s*[-–)]?\s+(?=(?:o|a|constitui|contrata|aquisi|credencia|presta|registro|objeto)\b)/iu, null],
  [/^(?:licita[çc][ãa]o|procedimento|processo)\s*[-–:]\s*/iu, null],
  [new RegExp(String.raw`^(?:o\s+)?(?:presente\s+)?(?:objeto|finalidade|objetivo)\s+(?:(?:a\s+ser|deste?a?|da|do|de)\s+[^,:]{2,80}?\s+)?(?:é|consiste|refere-se|será)\s*(?:a|o|na|no|em|à|ao)?\s*:?\s+`, 'iu'), null],
  [new RegExp(String.raw`^(?:constitui|constituem|tem|é)\s+(?:como\s+|por\s+)?(?:o\s+)?objet[oi]v?o?\s+[^,:]{0,90}?(?:,\s+na\s+modalidade\s+[^,]{3,40},)?\s*:?\s*(?:a|o)?\s+${ATO}`, 'iu'), null],
  [new RegExp(String.raw`^(?:(?:o|a)\s+)?(?:presente\s+)?(?:abertura|instaura[çc][ãa]o|constitui[çc][ãa]o|formaliza[çc][ãa]o|realiza[çc][ãa]o|formação|elabora[çc][ãa]o)\s+(?:de\s+|do\s+)?(?:um\s+)?(?:processo|procedimento|registro|ata|chamamento|certame|licita[çc][ãa]o|edital|pregão)[^,;]{0,70}?\s+(?:para|visando|objetivando|destinad[oa]\s+(?:a|à|ao)|atrav[ée]s\s+de|por\s+meio\s+de)\s*(?:a|o)?\s+${ATO}`, 'iu'), null],
  [new RegExp(String.raw`^(?:(?:sistema\s+(?:de\s+)?)?registro\s+(?:formal\s+)?de\s+pre[çc]os?|ata\s+de\s+registro\s+de\s+pre[çc]os?|SRP|pregão(?:\s+eletrônico)?|edital(?:\s+de\s+\p{L}+)?|chamamento\s+público|chamada\s+pública|licitação)\s*(?:\([^)]{1,12}\)\s*)?(?:[-–:,]\s*|(?:pelo|por)\s+[^,]{3,40},\s*)?(?:para|visando|objetivando|destinad[oa]\s+(?:a|à|ao)|com\s+vistas\s+(?:a|à)|de)?\s*(?:fins\s+de\s+)?(?:a|o|à)?\s*${ATO}`, 'iu'), null],
  [new RegExp(String.raw`^(?:registrar\s+pre[çc]os?|registro\s+de\s+pre[çc]os?)\s+(?:para|de)\s+(?:${ADIADA}\s+)?`, 'iu'), null],
  [new RegExp(String.raw`^(?:para|com)\s+(?:os\s+)?fins\s+d[eao]\s+(?:realizar\s+)?(?:a\s+|o\s+)?`, 'iu'), null],
  [new RegExp(String.raw`^sele(?:ção|cionar)\s+(?:da\s+|de\s+|a\s+)?(?:melhor\s+proposta|proposta(?:s)?(?:\s+mais\s+vantajosas?)?)[^,;]{0,40}?\s+(?:para|visando|objetivando)\s+(?:a\s+|o\s+)?${ATO}`, 'iu'), null],
  [new RegExp(String.raw`^(?:(?:a|o)\s+)?${ADIADA}\s+${ATO}`, 'iu'), null],
  [new RegExp(String.raw`^convoca[çc][ãa]o\s+de\s+${QUEM}(?:\s*\([^)]*\))?\s+(?:em|para|a)\s+(?:prestar\s+)?(?:serviços\s+de\s+)?`, 'iu'), 'Credenciamento'],
  [new RegExp(String.raw`^(?:(?:a|o)\s+)?(?:chamamento\s+público\s+(?:para|de)\s+(?:o\s+)?)?credenciamento\s+(?:de|para)\s+(?:contratação\s+de\s+)?${QUEM}${ESPECIALIZADA}(?:\s*,?\s*(?:com\s+ou\s+sem\s+fins\s+lucrativos|que\s+tenham\s+interesse|interessad[oa]s))*\s*,?\s*(?:para|na|no|em|de|visando|objetivando|a)\s+(?:a\s+|o\s+|fins\s+de\s+|futura\s+|eventual\s+)*(?:(?:prestar|prestarem|prestação|execução|realização|fornecimento)\s*(?:d[eoa]s?\s+)?)?(?:serviços?\s+(?:profissiona(?:l|is)\s+|técnic[oa]s\s+|especializad[oa]s\s+|continuad[oa]s\s+)*(?:de|na\s+área\s+(?:de|da)|em|para)\s+)?`, 'iu'), 'Credenciamento'],
  [/^credenciamento\s+(?:para|de)\s+(?:o\s+|a\s+|os\s+|as\s+)?(?:prestação\s+de\s+)?(?:serviços?\s+(?:de\s+)?)?/iu, 'Credenciamento'],
  [new RegExp(String.raw`^(?:a\s+)?(?:contratação|seleção)(?:${ADIADA})?\s+(?:de|com)\s+${QUEM}${ESPECIALIZADA}(?:\s+(?:de|em|da|do|na|no)\s+(?:serviços?\s+(?:de|em)\s+)?(?:engenharia|direito\s+privado|construção\s+civil|arquitetura(?:\s+e\s+engenharia)?|área|atividades?|setor|segmento)(?:\s+d[aeo]\s+\p{L}+)?)?,?\s*(?:para|na|no|em|de|visando|objetivando|com\s+vistas\s+(?:a|à)|destinad[oa]s?\s+(?:a|à|ao))\s+(?:a\s+|o\s+|futura\s+e\s+eventual\s+|futura\s+|eventual\s+)*`, 'iu'), 'Serviço'],
  [new RegExp(String.raw`^(?:a\s+)?(?:contratação|seleção)(?:${ADIADA})?\s+de\s+${QUEM}${ESPECIALIZADA}\s+(?=serviços?|locaç|manutenç)`, 'iu'), 'Serviço'],
  [new RegExp(String.raw`^(?:a\s+)?contratação(?:${ADIADA})?\s+(?:de\s+)?(?=serviços?\s|locaç|manutenç|reforma|construç|pavimenta)`, 'iu'), 'Serviço'],
  [/^(?:empresas?|pessoas?\s+jurídicas?)\s+(?:especializadas?\s+)?(?:para|em|na|no|de)\s+(?:a\s+|o\s+)?/iu, 'Serviço'],
  [/^(?:a\s+)?(?:eventual\s+)?(?:prestação|execução|realização)(?:\s+(?:contínua|continuada|integrada|parcelada|futura|eventual|e|de\s+forma\s+contínua))*\s+(?:de|dos|do)\s+serviços?(?:\s+(?:comuns?|contínuos?|continuados?|técnicos?|especializados?|profissionais|gerais|diversos|e|de\s+natureza\s+contínua|,\s*sob\s+demanda,?))*(?:\s*[,-]\s*)?\s*(?:de|em|na\s+área\s+d[eao]|para(?:\s+a)?|relacionad[oa]s\s+a|relativ[oa]s\s+a)\s+/iu, 'Serviço'],
  [/^serviços?(?:\s+(?:comuns?|contínuos?|continuados?|técnicos?|especializados?|profissionais|gerais|diversos|e|de\s+natureza\s+contínua))*\s+(?:de|em|na\s+área\s+d[eao]|para(?:\s+a)?)\s+(?!engenharia$|engenharia\b|saúde$|terceiros)/iu, 'Serviço'],
  [/^prestação\s+(?:de\s+)?(?=assessoria|consultoria|manutenção|locação|transporte)/iu, 'Serviço'],
  [new RegExp(String.raw`^(?:(?:a|o)\s+)?(?:aquisição|aquisições|compra|fornecimento)(?:${ADIADA})?\s*(?:,\s*|\s+)(?:de|do|da|dos|das|em)\s+`, 'iu'), 'Compra'],
  [/^(?:a\s+)?execução\s+(?:das?|de)\s+(?:obras?\s+(?:de\s+|para\s+(?:a\s+)?|e\s+serviços\s+de\s+)?)?(?=constru|reforma|pavimenta|amplia|recape|drenag|obra)/iu, 'Obra'],
  [/^(?:empresa\s+de\s+)?engenharia\s*(?:[-–:]|para(?:\s+(?:a|o|as|os)(?!\p{L}))?)\s*(?:execução\s+(?:de|da|das)\s+)?/iu, 'Obra'],
];

/** Trocas que não mudam o sentido e deixam o título mais direto. */
const TROCAS: Array<[RegExp, string]> = [
  [/\*{2,}.*$/u, ''],
  [/\s*\((?![A-ZÀ-Ú]{2,6}\))[^()]*\)/gu, ''],
  [/\s*\([^()]*$/u, ''],
  [/["“”'‘’]/gu, ''],
  [/\bg[êe]neros\s+aliment[íi]cios\b/giu, 'alimentos'],
  [/\bg[êe]nero\s+aliment[íi]cio\b/giu, 'alimento'],
  [/\bmobili[áa]rios\b/giu, 'mobiliário'],
  [/\bar[\s-]condicionados?\b/giu, 'ar-condicionado'],
  [/\bar[\s-]condicionados?\b/giu, 'ar-condicionado'],
  [/\bm[ée]dico[\s-]+hospitalar(es)?\b/giu, 'médico-hospitalar$1'],
  [/\b(manuten[çc][ãa]o)\s+(?:preventiva|corretiva|preditiva)(?:\s*(?:,|e\/ou|e|ou|\/)\s*(?:preventiva|corretiva|preditiva|emergencial))*/giu, '$1'],
  [/,?\s*\b(?:zero|0)\s*(?:quil[ôo]metros?|km)\b/giu, ''],
  [/\bseguintes\s+/giu, ''],
  [/\b(?:em\s+)?vias\s+p[úu]blicas\s*$/iu, ''],
  [/\bdestinad[oa]s?\s+(?:exclusivamente\s+)?(?:a|à|ao|às|aos)\s+(?:compor\s+a\s+|o\s+|a\s+)?/giu, 'para '],
  [/\bpara\s+(?:a\s+|o\s+|as\s+|os\s+)?(?:(?:atendimento|atender|suprir|suprimento|composi[çc][ãa]o|compor)(?:\s+(?:a|à|às|ao|aos|as|das|da|de|do|o|os))?\s*(?:(?:necessidades?|demandas?|manuten[çc][ãa]o)\s+(?:da|do|das|dos|de)?\s*)?)(?=merenda|alimenta[çc][ãa]o\s+escolar|agricultura\s+familiar|programa\s+nacional)/giu, 'para '],
  [/\s*[-–,]?\s*(?:via|pelo|por\s+meio\s+d[eo]|atrav[ée]s\s+d[eo]|mediante)\s+(?:sistema\s+(?:de\s+)?)?registro\s+de\s+pre[çc]os?.*$/iu, ''],
  [/(^|\s)0+(?=[1-9]\d*\s)/gu, '$1'],
  [/(\p{L})\.(?=\p{Ll})/gu, '$1 '],
  [/\s+d[ao]s?\s+rede\s+(?:p[úu]blica\s+)?(?:(?:municipal|estadual|federal)\s+)?de\s+(?:ensino|educa[çc][ãa]o|sa[úu]de)\b/giu, ''],
  [/\s{2,}/gu, ' '],
];

/** Começos de complemento que só dizem para quem, onde ou como: o título para antes deles. */
const ANTES: Array<[RegExp, string]> = [
  [/\((?:s|es|is)\)/giu, ''],
  [/,\s*(?:sob|em|no|pelo)\s+(?:o\s+)?regime\s+(?:de\s+)?[^,]{3,60},/giu, ''],
  [/\bcontrata[çc][ãa]o\s+(?:semi-?\s?integrada|integrada|direta|emergencial)\b/giu, 'contratação'],
  [/\bcredenciamento\s+(?:\(chamamento\s+público\)|paralelo(?:\s+e\s+não\s+excludente)?|paralelos?[^,]{0,30}excludentes?)/giu, 'credenciamento'],
  [/\bcredenciamento\s+(?:de|para)\s+credenciamento\b/giu, 'credenciamento'],
  [/\bde\s+direito\s+(?:público|privado)(?:\s+(?:e|ou|e\/ou)\s+(?:público|privado))?/giu, ''],
  [/,?\s*\bsob\s+demanda\b,?/giu, ''],
  [/,?\s*\bde\s+(?:forma|modo|natureza)\s+(?:contínu[oa]|continuad[oa]|parcelad[oa]|fracionad[oa]|eventual|emergencial|comum)(?:\s+e\s+(?:parcelad[oa]|fracionad[oa]|eventual|contínu[oa]))?\b,?/giu, ''],
  [/\bsist\.?\s+de\s+reg\w*\.?\s+de\s+pre[çc]os?/giu, 'registro de preços'],
];
const COMPLEMENTO = new RegExp(
  String.raw`(?:,\s*|\s+[-–]\s+|\s+)(?:` +
    [
      String.raw`em\s+conformidade`, String.raw`nos\s+termos`, String.raw`(?:de\s+)?(?:acordo|modo)\s+`, String.raw`a\s+ser(?:em)?\s`, String.raw`que\s`,
      String.raw`(?:cuj|qua)[oai]s?\s`, String.raw`sob\s+(?:demanda|o\s+regime|regime)`, String.raw`em\s+regime`, String.raw`por\s+(?:um\s+)?(?:conta|demanda|per[íi]odo|lote|item)`,
      String.raw`isoladamente`, String.raw`nas\s+condi[çc]`, String.raw`podendo`, String.raw`devidamente`, String.raw`legalmente`, String.raw`tais\s+como`, String.raw`totalizando`, String.raw`objetivando`, String.raw`constantes?`, String.raw`consistentes?`, String.raw`usando`, String.raw`utilizando`, String.raw`com\s+base\s`,
      String.raw`(?:para|d[aoe]s?|n[ao]s?|em|pel[ao])\s+(?:(?:a|o|as|os)\s+)?(?:(?:diversas?|diferentes|demais|v[áa]ri[ao]s|todas?\s+(?:as\s+)?)\s*)?(?:necessidades?|demandas?|administra[çc][ãa]o\s+(?:p[úu]blica|municipal)|munic[íi]pio|secretarias?|prefeitura|c[âa]mara|fundo\s+municipal|departamentos?|[óo]rg[ãa]os?|unidades?\s+(?:administrativ|organizaciona|gestora|vinculad|consumidor|requisitant)|estado\s+d|governo)`,
    ].join('|') +
    ')',
  'iu',
);

/** Finalidade que diferencia uma compra genérica ("alimentos", "mobiliário"): volta ao título quando o objeto a cita. */
const FINALIDADES: Array<{ se: RegExp; objeto: RegExp; texto: string; ja: RegExp }> = [
  { se: /\b(?:mobili[áa]rio|m[óo]veis)\b/iu, objeto: /\b(?:unidades?\s+escolar|escolas?\b|rede\s+(?:p[úu]blica\s+)?(?:municipal|estadual)\s+de\s+ensino|educa[çc][ãa]o\s+infantil)/iu, texto: 'escolar', ja: /escolar/iu },
  { se: /\balimentos?\b|horti|carnes?\b|p[ãa]es\b/iu, objeto: /\bagricultura\s+familiar/iu, texto: 'da agricultura familiar', ja: /agricultura/iu },
  { se: /\balimentos?\b|horti|carnes?\b|p[ãa]es\b/iu, objeto: /\b(?:merenda|alimenta[çc][ãa]o\s+escolar)/iu, texto: 'para merenda escolar', ja: /merenda|escolar|agricultura/iu },
];

const SOLTA = /^(?:de|da|do|das|dos|e|em|na|no|nas|nos|a|o|as|os|à|ao|às|aos|para|com|por|pela|pelo|sem|sob|ou|e\/ou|entre|um|uma|seu|sua|seus|suas|até|como|tipo|sobre|que|mais|menos|incluindo|realizarem|-|–|&)$/iu;

const palavras = (t: string): string[] => t.split(/\s+/).filter(Boolean);
export const contarPalavras = (t: string): number => palavras(t).length;

const FIM = /[\s,;:./–-]+$/u;

/** Tira do fim as palavras que pedem continuação ("de", "para a") e a pontuação. */
function semPontaSolta(t: string): string {
  const p = palavras(t.replace(FIM, ''));
  while (p.length > 1 && SOLTA.test(p[p.length - 1].replace(FIM, ''))) p.pop();
  return p.join(' ').replace(FIM, '');
}

const minuscula = (t: string): string => {
  const primeira = palavras(t)[0] ?? '';
  return (primeira.match(/\p{Lu}/gu) ?? []).length >= 2 ? t : t.replace(/^\p{Lu}/u, (l) => l.toLocaleLowerCase('pt-BR'));
};
const maiuscula = (t: string): string => t.replace(/^\p{Ll}/u, (l) => l.toLocaleUpperCase('pt-BR'));

/** Siglas com vogal que não estão na lista comum, frequentes em objetos de compra. */
const SIGLAS_EXTRAS = new Set(['OPME', 'CFTV', 'RFID', 'ANATEL', 'ANEEL', 'DNA', 'LAN', 'WAN', 'VPN', 'SMP', 'PMOC', 'SESC', 'SENAI', 'SENAC', 'SEBRAE', 'ERP', 'SAAS', 'CBUQ', 'EEEF', 'EEEM', 'SUAS', 'CRE', 'ACS', 'OCS', 'OAB', 'EJA', 'UFV', 'PPCI', 'AVCB', 'GNSS', 'IPVA', 'DPVAT', 'EVA', 'CNC', 'IOT', 'IA', 'BI', 'PABX', 'VOIP', 'NFE']);
const SO_PALAVRAS = /^(?:E|DE|DA|DO|DAS|DOS|EM|NA|NO|NAS|NOS|PARA|COM|POR|SEM|OBRA|REDE|AREA|ÁREA|BENS|GÁS|GAS|COMO|TIPO|ÁGUA|AGUA|USO|VIA|VIAS|LUZ|AR)$/u;

/**
 * Caixa do título: trecho em MAIÚSCULAS vira minúscula (duas palavras gritadas seguidas não são sigla; sozinha e curta, é),
 * e palavra comum com inicial maiúscula no meio da frase também ("Materiais Hospitalares"). Nome próprio fica.
 */
function caixaNormal(t: string): string {
  const gritada = (p: string | undefined): boolean => !!p && p.length > 1 && /\p{Lu}/u.test(p) && p === p.toLocaleUpperCase('pt-BR');
  const lista = t.match(/[\p{L}\d]+/gu) ?? [];
  let i = -1;
  return t.replace(/[\p{L}\d]+/gu, (p) => {
    i++;
    const min = p.toLocaleLowerCase('pt-BR');
    if (i > 0 && /^[EO]$/.test(p)) return min;
    if (SIGLAS_EXTRAS.has(p.toLocaleUpperCase('pt-BR')) && (p === min || gritada(p)) && !PALAVRAS_COMUNS.has(min)) return p.toLocaleUpperCase('pt-BR');
    if (gritada(p)) {
      if (p === 'TO' && i > 0 && /^lan$/i.test(lista[i - 1])) return min;
      if (SIGLAS.has(p) || /\d/.test(p) || /^[IVX]+$/.test(p) || !/[AEIOUÁÉÍÓÚÂÊÔÃÕÀ]/u.test(p)) return p;
      const vizinha = [lista[i - 1], lista[i + 1]].some((v) => gritada(v) && !SIGLAS.has(v));
      return p.length <= 5 && !vizinha && !SO_PALAVRAS.test(p) && !PALAVRAS_COMUNS.has(min) ? p : min;
    }
    return i > 0 && /^\p{Lu}\p{Ll}+$/u.test(p) && PALAVRAS_COMUNS.has(min) ? min : p;
  });
}

/** Limites naturais da frase, do mais forte para o mais fraco: onde o título pode parar sem ficar pela metade. */
const LIMITES: readonly RegExp[] = [/[.;]\s+|\s[-–]\s|,\s+(?:com|incluindo|sendo|para|bem|conforme|por|em|sob|compreend|contempl|além|inclusive)\b/giu, /,\s+/gu, /\s+(?=(?:com|para|por|incluindo|inclusive|mediante|através|sem|sob|entre|junto|localizad|situad)\b)/giu, /\s+(?=(?:em|na|no|nas|nos|e)\s)/giu, /\s+(?=(?:de|da|do|das|dos)\s)/giu];

/** Encurta até o limite de palavras parando num ponto natural; nunca no meio de uma expressão nem com reticências. */
function encurtar(t: string, max: number): string {
  if (contarPalavras(t) <= max) return semPontaSolta(t);
  for (const limite of LIMITES) {
    let melhor = '';
    for (const m of t.matchAll(limite)) {
      const parte = semPontaSolta(t.slice(0, m.index));
      const n = contarPalavras(parte);
      if (n > max) break;
      if (n >= MIN_PALAVRAS - 1) melhor = parte;
    }
    if (melhor) return melhor;
  }
  return semPontaSolta(palavras(t).slice(0, max).join(' '));
}

const GENERICO = /^(?:execu[çc][ãa]o|disponibiliza[çc][ãa]o|realiza[çc][ãa]o|contrata[çc][ãa]o de empresas?.*|solicita[çc][ãa]o de .*|presta[çc][ãa]o|profissionais(?: e pessoas.*)?|obras? de engenharia|servi[çc]os? (?:comu(?:m|ns) )?de engenharia|presta[çc][ãa]o de servi[çc]os?|sele[çc][ãa]o de (?:empresa|proposta).*|pessoas? (?:f[íi]sica|jur[íi]dica).*|registro\s+de\s+pre[çc]os?|contrata[çc][ãa]o|aquisi[çc][ãa]o|servi[çc]os?|credenciamento|chamamento(?:\s+p[úu]blico)?|licita[çc][ãa]o|edital|preg[ãa]o|empresas?|obras?|engenharia|objeto|material|materiais|produtos?|bens)$/iu;
const JA_E_ACAO = /^(?:aquisi|compra|fornecimento|contrata|credencia|servi[çc]o|loca[çc]|manuten|constru|reforma|obra|concess|aliena|leil|permiss|execu|presta|loca[çc]ão)/iu;

/** Quem se credencia (leiloeiros, clínicas): "Credenciamento de"; o serviço prestado: "Credenciamento para". */
const PROFISSIONAL = /^(?:leiloeir|emissora|r[áa]dios?\b|ag[êe]ncia|agente|cl[íi]nica|laborat[óo]rio|produtor|terapeuta|organiza|entidade|institui|profission|m[ée]dic[oa]s?\b|psic[óo]log|fisioterapeuta|fonoaudi[óo]log|nutricionista|artista|banda|atra[çc]|hosp|hot[ée]|estabelecimento|operadora|banco|empresa|of[ií]cina|farm[áa]cia|posto|arquitet|engenheir|advogad|instrutor|oficineir|professor|motorista|pessoa|microempre|prestador|fornecedor|cooperativa|agricultor|associa|grupo|jornal|ve[íi]culos\s+de\s+comunica|corretor|perit|int[ée]rprete|tradutor|avaliador|parecerista|guia|taxista|permission)/iu;

/** Última vírgula de uma lista cortada vira "e": "Locação, montagem, instalação" → "Locação, montagem e instalação". */
function fecharLista(t: string, max: number): string {
  if (/\s(?:e|ou)\s(?!.*,)/u.test(t)) return t;
  const i = t.lastIndexOf(', ');
  if (i < 0 || /^(?:com|em|para|por|sem|sob|de|da|do|no|na|tipo|novo|nova|incluindo|inclusive|al[ée]m|tendo)\b/iu.test(t.slice(i + 2))) return t;
  const fechada = `${t.slice(0, i)} e ${t.slice(i + 2)}`;
  return contarPalavras(fechada) <= max ? fechada : t.slice(0, i);
}

function comTipo(t: string, tipo: TipoObjeto | null): string {
  if (JA_E_ACAO.test(t)) return t;
  if (tipo === 'Compra') return `Aquisição de ${minuscula(t)}`;
  if (tipo === 'Credenciamento') return `Credenciamento ${PROFISSIONAL.test(t) ? 'de' : 'para'} ${minuscula(t)}`;
  if (tipo === 'Obra' && /^(?:pavimenta|recape|drenag|infraestrutura|revitaliza|urbaniza|conten[çc]|cal[çc]amento|saneamento)/iu.test(t)) return `Obras de ${minuscula(t)}`;
  return t;
}

function gerar(objeto: string): TituloEdital {
  const aberto = semAbertura(ANTES.reduce((x, [de, para]) => x.replace(de, para), limparEspacos(objeto)), EXTRAS);
  let { tipo } = aberto;
  let t = caixaNormal(aberto.texto);
  for (const [de, para] of TROCAS) t = t.replace(de, para);
  t = t.replace(/^[\s\-–:;,.*]+/, '').replace(/^(?:(?:a|o|as|os)\s+)(?=\p{L}{4,})/iu, '');
  for (const corte of [COMPLEMENTO, CAUDA]) {
    const m = corte.exec(t);
    // Só corta se o que sobra já diz alguma coisa ("Balanças", não "De").
    if (m && m.index >= 8) t = t.slice(0, m.index);
  }
  // ", com fornecimento de peças", ", para pacientes": sai quando o que vem antes já é um título.
  const acessorio = /,\s+(?:de\s+(?:menor|boa)|a\s|com|para|incluindo|inclusive|sendo|tendo|por|em|sem|sob|abrang|compreend|novo|nova|promovid|denominad)/iu.exec(t);
  if (acessorio && contarPalavras(t.slice(0, acessorio.index)) >= 2) t = t.slice(0, acessorio.index);
  t = semPontaSolta(t);
  if (!t || GENERICO.test(t) || (t.match(/\p{L}/gu) ?? []).length < 4) {
    // Sobrou só a casca ("Execução"): usa a frase sem os cortes; se nem ela disser algo, o começo do objeto.
    const inteiro = caixaNormal(aberto.texto).replace(/\s*\([^)]*\)/g, '').replace(/,[^,]{3,60},\s*(?=d[eoa]s?\s)/u, ' ');
    const base = contarPalavras(inteiro) > 2 ? inteiro : caixaNormal(textoLimpo(objeto)).replace(/\s*\([^)]*\)/g, '');
    return { titulo: maiuscula(encurtar(base, MAX_PALAVRAS)), tipo: contarPalavras(inteiro) > 2 ? tipo : null };
  }
  if (OBRA.test(t) && tipo !== 'Credenciamento') tipo = 'Obra';
  const prefixo = contarPalavras(comTipo(t, tipo)) - contarPalavras(t);
  let titulo = comTipo(fecharLista(encurtar(t, MAX_PALAVRAS - prefixo), MAX_PALAVRAS - prefixo), tipo);
  const finalidade = FINALIDADES.find((f) => f.se.test(titulo) && f.objeto.test(objeto) && !f.ja.test(titulo));
  if (finalidade && contarPalavras(`${titulo} ${finalidade.texto}`) <= 8) titulo = `${titulo} ${finalidade.texto}`;
  // Trava de fidelidade: se uma regra estragou uma palavra, fica o título direto do objeto.
  if (!tituloFiel(titulo, objeto)) return { titulo: encurtar(assunto(objeto).titulo.replace(/…$/, ''), MAX_PALAVRAS), tipo };
  return { titulo: maiuscula(titulo), tipo };
}

const memoria = new Map<string, TituloEdital>();
/** Título simplificado do objeto (guardado em memória: a mesma lista é desenhada várias vezes). */
export function tituloSimples(objeto: string): TituloEdital {
  const pronto = memoria.get(objeto);
  if (pronto) return pronto;
  const novo = gerar(objeto);
  if (memoria.size >= 2000) memoria.clear();
  memoria.set(objeto, novo);
  return novo;
}

/** Palavras que o título pode usar sem estarem no objeto: o verbo do tipo e as trocas de TROCAS. */
const EQUIVALENTES = new Set(['aquisicao', 'credenciamento', 'obras', 'obra', 'servicos', 'servico', 'alimentos', 'alimento', 'mobiliario', 'escolar', 'merenda', 'agricultura', 'familiar', 'para']);
const raiz = (p: string): string => p.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Palavras do título que não vêm do objeto (nem são equivalentes permitidos): título fiel devolve lista vazia. */
export function palavrasInventadas(titulo: string, objeto: string): string[] {
  const doObjeto = new Set((raiz(objeto).match(/[a-z0-9]+/g) ?? []).flatMap((p) => [p, p.replace(/^0+/, '')]));
  return (raiz(titulo).match(/[a-z0-9]+/g) ?? []).filter((p) => p.length > 3 && !doObjeto.has(p) && !EQUIVALENTES.has(p));
}
export const tituloFiel = (titulo: string, objeto: string): boolean => palavrasInventadas(titulo, objeto).length === 0;
