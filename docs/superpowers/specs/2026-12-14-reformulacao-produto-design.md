# Reformulação do produto (14/12/2026)

Pedido do João: transformar o site em "o radar de oportunidades comerciais da sua empresa no mercado público", com cara de SaaS
maduro, sem reconstruir do zero. Este documento registra as decisões; o que já funciona (login, assinatura, alertas, endereços,
SEO) não muda.

## Sistema visual
- Cores da marca mantidas (azul-marinho, laranja, verde, azul, ouro). O papel fica mais claro (`surface` #F8F7F3) e as áreas
  passam a se separar por linha fina, não por blocos arredondados. Laranja só na ação principal; verde = aberto/positivo;
  ouro = prazo curto; vermelho-alaranjado = encerra hoje ou amanhã; azul = informação.
- Uma escala de cantos: 6 (etiqueta), 8 (campo, botão: `rounded-sm`), 14 (cartão: `rounded-lg`). Nada de pílula em botão, fora
  o botão flutuante Mapa/Lista do celular e os alternadores. Sombras só no que flutua.
- Ícones Lucide, traço 1,75, reunidos em `components/inicio/Icones.tsx` (os nomes antigos continuam, o desenho é do Lucide).
- Peças comuns em `components/ui/`: `estilos.ts` (botões, campo, etiqueta, cartão).

## Título simplificado
`lib/titulo.ts`, por regras, no desenho da tela: sem IA, sem custo e sem chamada por página. O objeto oficial fica intacto no banco e
inteiro na página do edital. Trava de fidelidade (`tituloFiel`): palavra que não está no objeto derruba o título para o texto
direto. Medido em 4.000 editais: antes 40% entre 4 e 12 palavras e 40% cortados com "…"; agora 90% entre 4 e 12, nenhum cortado,
nenhum com palavra inventada. Endereço do edital não muda (o slug é o identificador do PNCP).
IA para títulos: não implementada (tem custo e depende do ok do João). Desenho para quando entrar: tabela nova (migração própria,
`titulos_ia` com id da contratação, hash do objeto, título e data) preenchida por um passo separado do worker só para os objetos que
as regras não resolvem; mudou o objeto, muda o hash e refaz; o título da IA passa pela mesma trava de fidelidade; a página só lê a
tabela, nunca chama a IA.

## Página inicial = lista
- Sem busca: título "Descubra o que o governo está comprando.", uma frase, campo de busca, exemplos (conferidos no banco) e três
  números do banco: abertas agora, publicadas nos últimos 7 dias e o valor estimado típico (mediana, `panorama_abertos`). Nunca a
  soma do país: ela é dominada por valores digitados errado no PNCP (há edital de R$ 26,9 bi). Com busca: só o campo e o resultado.
- Barra de filtros presa no topo; lista e mapa lado a lado (padrão), só lista ou só mapa (`vista=lista|mapa`).
- Celular: lista primeiro, botão flutuante Mapa/Lista, filtros em folha de baixo.
- Filtros novos: valor máximo, ME/EPP, prazo 7/15/30 dias, publicação 3/7/30 dias, categoria. ME/EPP e valor máximo no mapa e
  a data de publicação dependem da 0026 (só filtros: `p_publicada_dias` em buscar_editais; `p_valor_max`, `p_so_me_epp` e
  `p_publicada_dias` em mapa_editais; parâmetros no fim com padrão nulo, então o site no ar continua funcionando antes e depois).
  Aplicar a 0026 antes de publicar o site novo: sem ela, esses filtros dão erro.
- Valor agregado: soma do que os órgãos informaram, sempre dito assim. Nunca "R$ 0,00".

## Página do edital
Cabeçalho (situação, título, órgão, local, salvar, compartilhar), resumo executivo (valor, prazo, modalidade, critério, ME/EPP) com
"Abrir edital oficial", linha do tempo e cinco abas: Visão geral, Itens e lotes, Requisitos, Documentos, Informações completas.
Todo o conteúdo do servidor está no HTML (as abas só escondem), então o Google continua lendo tudo. Requisitos mostra só o que
veio nos dados e diz onde conferir o resto; nunca declara que a empresa pode ou não participar.
Dados da compra que o banco não guarda (processo, número da compra, amparo legal, modo de disputa, instrumento, orçamento, sistema
que publicou, fontes orçamentárias, datas de inclusão e alteração) vêm da API de consulta do PNCP no navegador (`lib/pncp/compra.ts`,
mesmo esquema de documentos e itens; o servidor nunca chama o PNCP). Documentos com data de publicação, abrir e baixar. Itens com
pesquisa, 50 primeiro e "Carregar todos". Linha do tempo só com as datas que existem (publicação, abertura e encerramento das
propostas); a sessão pública não vem nos dados e não aparece.
Resumo inteligente: hoje o "O que será contratado" é montado por regras só com dados oficiais e diz isso; o objeto oficial fica na
aba Informações completas. Resumo por IA dos documentos: não implementado (custo). Desenho: tabela `resumos_edital` (id, hash dos
documentos, resumo, cada afirmação com o documento e a página de origem), preenchida em lote; a tela separaria "Oficial" de
"Interpretação" e nunca decidiria elegibilidade.

## Diagnóstico por CNPJ
O CNAE da empresa sugere as categorias (as da atividade principal marcadas); a pessoa confirma, desmarca ou escreve os próprios
produtos, e escolhe a UF da empresa ou o Brasil. O painel mostra números do banco (`/api/diagnostico`): editais abertos, valores
estimados, publicados e que encerram em 7 dias, quem mais compra e onde. Aviso: compatível quer dizer que o edital fala do que a
empresa vende; quem diz se ela pode participar é o edital. Chamada: "Monitore novas oportunidades para sua empresa."

## Pro
Convite no ponto em que ajuda: depois da busca ("Receba automaticamente novas oportunidades para esta pesquisa."), do CNPJ
("Monitore novas oportunidades para sua empresa.") e ao salvar ("Organize suas licitações e acompanhe os próximos prazos."). Uma linha com botão, sem pop-up nem faixa no topo da inicial.
Preços, limite de 5 editais por pesquisa e regras não mudam.

## Dados
- Sincronização: avanço guardado por dia (bd5b682). A tela mostra a data em que os dados estão completos, não a da última tentativa.
- Prazo em 2099 ou 9999 aparece como "Sem data final".

## Fica para depois (sem dado hoje)
Histórico de compras por órgão, empresas vencedoras, preços praticados, sazonalidade e recorrência: dependem de guardar contratos e
resultados do PNCP (a retenção atual é de 7 dias após o encerramento). Também: valor agregado sem os valores fora da curva
(hoje a soma dos resultados aparece como "em valores estimados" e pode ser inflada por um edital digitado errado), leitura
automática dos requisitos dos documentos e os resumos e títulos por IA descritos acima.
