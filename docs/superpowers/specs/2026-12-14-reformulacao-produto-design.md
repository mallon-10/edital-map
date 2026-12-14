# Reformulação do produto (14/12/2026)

Pedido do João: transformar o site em "o radar de oportunidades comerciais da sua empresa no mercado público", com cara de SaaS
maduro, sem reconstruir do zero. Este documento registra as decisões; o que já funciona (login, assinatura, alertas, endereços,
SEO) não muda.

## Sistema visual
- Cores da marca mantidas (azul-marinho, laranja, verde, azul, ouro). O papel fica mais claro (`surface` #F8F7F3) e as áreas
  passam a se separar por linha fina, não por blocos arredondados. Laranja só na ação principal; verde = aberto/positivo;
  ouro = prazo curto; vermelho-alaranjado = encerra hoje ou amanhã; azul = informação.
- Uma escala de cantos: 6 (etiqueta), 8 (campo, botão), 12 (cartão). Sombras só no que flutua.
- Ícones Lucide, traço 1,75, reunidos em `components/inicio/Icones.tsx` (os nomes antigos continuam, o desenho é do Lucide).
- Peças comuns em `components/ui/`: `estilos.ts` (botões, campo, etiqueta, cartão).

## Título simplificado
`lib/titulo.ts`, por regras, no desenho da tela: sem IA, sem custo e sem chamada por página. O objeto oficial fica intacto no banco e
inteiro na página do edital. Trava de fidelidade (`tituloFiel`): palavra que não está no objeto derruba o título para o texto
direto. Medido em 4.000 editais: antes 40% entre 4 e 12 palavras e 40% cortados com "…"; agora 90% entre 4 e 12, nenhum cortado,
nenhum com palavra inventada. Endereço do edital não muda (o slug é o identificador do PNCP).
IA em lote (opcional, desligada): tabela `titulos_ia` (0026) e `worker/titulos` geram só para objetos que as regras não resolvem,
guardam o hash do objeto (mudou, refaz) e passam pela mesma trava. Sem `ANTHROPIC_API_KEY`, nada roda.

## Página inicial = lista
- Sem busca: título curto, uma frase, campo de busca, exemplos e três números do banco (abertas, valor informado, novas em 7
  dias; sem novas, o número some). Com busca: só o campo e o resultado.
- Barra de filtros presa no topo; lista e mapa lado a lado (padrão), só lista ou só mapa (`vista=lista|mapa`).
- Celular: lista primeiro, botão flutuante Mapa/Lista, filtros em folha de baixo.
- Filtros novos: valor máximo, ME/EPP, prazo 7/15/30 dias, publicação 3/7/30 dias, categoria. ME/EPP e valor máximo no mapa e
  a data de publicação dependem da 0026.
- Valor agregado: soma do que os órgãos informaram, sempre dito assim. Nunca "R$ 0,00".

## Página do edital
Cabeçalho (situação, título, órgão, local, salvar, compartilhar), resumo executivo (valor, prazo, modalidade, critério, ME/EPP) com
"Abrir edital oficial", linha do tempo e cinco abas: Visão geral, Itens e lotes, Requisitos, Documentos, Informações completas.
Todo o conteúdo do servidor está no HTML (as abas só escondem), então o Google continua lendo tudo. Requisitos mostra só o que
veio nos dados e diz onde conferir o resto; nunca declara que a empresa pode ou não participar.
Resumo do edital por IA: só a arquitetura (tabela `resumos_edital` com hash dos documentos, página de origem por item); nada na tela.

## Pro
Convite no ponto em que ajuda: depois da busca, do CNPJ e ao salvar. Uma linha com botão, sem pop-up nem faixa no topo da inicial.
Preços, limite de 5 editais por pesquisa e regras não mudam.

## Dados
- Sincronização: avanço guardado por dia (bd5b682). A tela mostra a data em que os dados estão completos, não a da última tentativa.
- Prazo em 2099 ou 9999 aparece como "Sem data final".

## Fica para depois (sem dado hoje)
Histórico de compras por órgão, empresas vencedoras, preços praticados, sazonalidade e recorrência: dependem de guardar contratos e
resultados do PNCP (a retenção atual é de 7 dias após o encerramento).
