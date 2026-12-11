# Sessões de dezembro de 2026 e janeiro de 2027: fatos, ativos e fontes

Cadastradas em 10/12/2026: sete sessões de sábado às 20:30, na Sala 24, uma por sábado de 19/12/2026 a 30/01/2027. O catálogo passa de 25 sessões e 26 filmes para 32 sessões e 33 filmes. Decisões e resultados dos testes em `docs/FASE2.md`, seções 6 e 7.

**Datas.** O proprietário mandou oito títulos com datas e depois corrigiu: Entrevista com o Demônio já estava cadastrada (05/12/2026) e não entra de novo, e cada um dos outros sobe uma data, a começar por Sisu em 26/12. A lista trazia 23/01/2026 e 30/01/2026 para Onde os Fracos Não Têm Vez e Demolição; como vêm depois de 16/01/2027 e cairiam no passado, foram cadastradas em 2027. "Cães de Guerra" é War Dogs (2016), de Todd Phillips, o título brasileiro.

**Como foi feito.** Para cada filme, uma ficha com pelo menos duas fontes por fato, verificada por um segundo agente independente, que tentou refutar cada item e entregou a `propostaFinal`; a escolha de imagens no TMDB; um dossiê de cenas verificáveis; os textos; e uma revisão independente dos textos contra o dossiê e as fontes. Nenhum navegador foi usado na pesquisa. A reprodução dos trailers foi testada depois no site, com `tools/testes/trailers.mjs`. Os dados completos, com todas as URLs, estão em `sessoes-2026-12/` nesta pasta: `<slug>.ficha.json`, `<slug>.verificacao.json`, `<slug>.dossie.json`, `<slug>.imagens.json` e `<slug>.textos-final.json` (o texto final, cada frase mudada na revisão e as fontes conferidas). Esses arquivos ficam como a pesquisa os entregou e citam a pasta de trabalho temporária, que não está no repositório; onde a escolha mudou depois, vale este relatório.

**Fontes que não abriram.** O TMDB passou a responder 403 com uma checagem anti-robô à maior parte das consultas, e o IMDb também deu 403; nenhum dos dois foi contornado. Onde o TMDB não abriu, o id veio do Wikidata e foi confirmado pelo Letterboxd ou pelo JustWatch. O DOU (in.gov.br) redirecionou toda busca para a página inicial da Imprensa Nacional, inclusive uma portaria conhecida usada como controle: nenhuma portaria de classificação pôde ser consultada.

## Visão geral

| Data | Sessão | Original | Ano | Direção | Min | Classif. | TMDB | IMDb | Slug |
|---|---|---|---:|---|---:|---|---:|---|---|
| 19/12/2026 sáb 20:30 | Advogado do Diabo | The Devil's Advocate | 1997 | Taylor Hackford | 144 | 18 (Prime Video e HBO Max) | 1813 | tt0118971 | `the-devils-advocate-1997` |
| 26/12/2026 sáb 20:30 | Sisu: Uma História de Determinação | Sisu | 2022 | Jalmari Helander | 91 | 16 (Netflix e Apple TV, A16) | 840326 | tt14846026 | `sisu-2022` |
| 02/01/2027 sáb 20:30 | A Origem | Inception | 2010 | Christopher Nolan | 148 | 14 (Prime Video) | 27205 | tt1375666 | `inception-2010` |
| 09/01/2027 sáb 20:30 | Cães de Guerra | War Dogs | 2016 | Todd Phillips | 114 | 16 (Netflix) | 308266 | tt2005151 | `war-dogs-2016` |
| 16/01/2027 sáb 20:30 | Efeito Borboleta | The Butterfly Effect | 2004 | Eric Bress & J. Mackye Gruber | 113 | 16 (Apple TV) | 1954 | tt0289879 | `the-butterfly-effect-2004` |
| 23/01/2027 sáb 20:30 | Onde os Fracos Não Têm Vez | No Country for Old Men | 2007 | Joel Coen & Ethan Coen | 122 | 16 (Netflix) | 6977 | tt0477348 | `no-country-for-old-men-2007` |
| 30/01/2027 sáb 20:30 | Demolição | Demolition | 2015 | Jean-Marc Vallée | 101 | 16 (HBO Max) | 303991 | tt1172049 | `demolition-2015` |

As classificações são indicações das plataformas brasileiras, não portarias. Fontes, divergências e o critério em `classificacao-etaria.md`, linhas 27 a 33.

## Ano de cada filme

O catálogo mostra o ano da primeira exibição pública, festivais incluídos.

- **Advogado do Diabo: 1997.** Lançamento nos EUA em 17/10/1997 (Wikipedia, Box Office Mojo, AFI); no Brasil, 01/01/1998 (Folha de S.Paulo da data). Uma premiere em 13/10/1997 só tem fontes fracas e não muda o ano.
- **Sisu: 2022.** Estreia no Festival de Toronto, mostra Midnight Madness, em 09/09/2022; cinema na Finlândia em 27/01/2023. Não foi achada estreia em cinema no Brasil.
- **A Origem: 2010.** Premiere em Londres em 08/07/2010; Brasil em 06/08/2010.
- **Cães de Guerra: 2016.** Premiere em Nova York em 03/08/2016 (só a Wikipedia); EUA em 19/08/2016; Brasil em 08/09/2016.
- **Efeito Borboleta: 2004.** Festival de Sundance, 17/01/2004; EUA em 23/01/2004; Brasil em 23/07/2004, pela Europa Filmes.
- **Onde os Fracos Não Têm Vez: 2007.** Competição de Cannes em 2007; Brasil em 01/02/2008. Cannes registra 2006 como ano de produção, o que não muda o ano exibido.
- **Demolição: 2015.** Abertura do Festival de Toronto em 10/09/2015; EUA em 08/04/2016; no Brasil saiu direto em DVD em 2016, pela Sony. O TMDB mostra 2016, pela data comercial.

## Decisões de ficha

- **Advogado do Diabo.** Título sem artigo, como no lançamento brasileiro; a HBO Max usa "O Advogado do Diabo". Classificação 18, o valor das duas plataformas com o número sem a letra A; o JustWatch dá 16 e a Apple TV dá "AL", autoclassificação.
- **Sisu.** `tituloCurto` "Sisu" para o herói. O vilão sai como "Bruno", como nas bases; "Bruno Helldorf" só aparece no Rotten Tomatoes e na Wikipedia, e os créditos finais não foram vistos.
- **A Origem.** Ariadne sai como Elliot Page, o nome atual, como Wendy Carlos em Laranja Mecânica; o crédito de 2010 era Ellen Page.
- **Cães de Guerra.** Categoria Crime, com Crime, Comédia Sombria e Drama, porque no catálogo a categoria é sempre o primeiro gênero. Roteiro "S. Chin, T. Phillips & J. Smilovic", com iniciais para caber no campo. O sexto do elenco é Shaun Toub, como Marlboro.
- **Efeito Borboleta.** Duração e classificação da versão de cinema (113 min, 16). A versão do diretor, de cerca de 120 min e com outro final, não tem idade publicada; se a sessão usar essa cópia, a duração muda. `direcaoCurta` "Bress & Gruber" para a home.
- **Onde os Fracos Não Têm Vez.** A ordem dos irmãos na direção, no roteiro e na produção segue o registro oficial do Oscar de 2008: Joel Coen e Ethan Coen. Categoria Suspense, o primeiro gênero nas fontes brasileiras.
- **Demolição.** A montagem é do próprio Vallée, creditado como Jay M. Glen. Ela saiu por repetir a direção, como em Entrevista com o Demônio, e ficam três créditos principais: roteiro, fotografia e design de produção. O filme não tem compositor creditado, só canções. Produção "Russ Smith", como no cartaz. Phil sai como "Phil Eastwood", nome dito no filme; Chris sai sem sobrenome, que o filme só dá a Karen.

## Trailers

| Sessão | videoId | Canal | Idioma | Observação |
|---|---|---|---|---|
| Advogado do Diabo | `etrZJJC4ox8` | Warner Bros. Rewind | en | Oficial da Warner, mas em 270p. Alternativa de 720p: `40hHA9n4C2o`, Rotten Tomatoes Classic Trailers |
| Sisu | `OGbr-aAnKTo` | Sony Pictures Releasing UK | en | O único trailer oficial em português é da HBO Max Brasil (`LkNCDW3R0Kg`), com a data de estreia na plataforma e "sem custo adicional" no cartão. Saiu por ser chamada datada de assinatura, sem precedente no catálogo |
| A Origem | `HiixbtN-O24` | Warner Bros. Pictures Brasil | pt-BR legendado | No teste do site, o player escolheu o áudio original em inglês, não a dublagem automática |
| Cães de Guerra | `EPFcsr0gpBE` | Warner Bros. Pictures Brasil | pt-BR legendado | |
| Efeito Borboleta | `kkWQLjI2rAU` | Rotten Tomatoes Classic Trailers | en | Exceção: não há upload de estúdio nem de distribuidora (Warner, New Line, Europa Filmes e plataformas procurados). Segue o precedente de O Senhor das Armas |
| Onde os Fracos Não Têm Vez | `A0oNrgumrlE` | Miramax | en | Fecha com cerca de 18 s de tela final da Miramax |
| Demolição | `3UnSXelOJo0` | SearchlightPictures | en | Nenhum trailer brasileiro oficial. O campo grava o nome do canal como o YouTube o mostra, igual ao de Casamento Sangrento |

Todos passaram nas checagens sem navegador: oEmbed 200, incorporável, sem trava de idade e com o Brasil na lista de países. Nesta rodada, a prévia do iframe youtube-nocookie passou a exigir o cabeçalho `Referer` de um site; sem ele, até trailers que tocam no site davam erro.

## Imagens

Todas do TMDB, cenas da lista sem idioma, salvo o cartaz. Nada com nudez, sangue em destaque, insígnia nazista legível ou o final. Como nas outras sessões, a cena 1 é o hero e a cena 2 é a direção, e o site repete as cenas até 14.

- **Advogado do Diabo.** Hero: Kevin no tribunal de Gainesville. O filme abre e volta a esse tribunal, e não deu para provar de qual dos dois momentos é o quadro; ele não mostra nada que só o final revela. Cartaz pt-BR com Milton e Kevin sobre fundo vermelho. Direção: os dois diante de um tribunal de Nova York, com recorte. Só 6 stills aceitáveis no TMDB, mais 2 recortes: 8 cenas.
- **Sisu.** Hero: Aatami ao entardecer, com o cão. Cartaz pt-BR com o título completo. Direção: a vila em chamas, com uma silhueta na estrada. Todos os quadros com soldados alemães mostram insígnias das SS legíveis, então nenhuma cena mostra os alemães. A cena 9 mostra Aatami em chamas, sem ferida visível. 9 cenas.
- **A Origem.** Hero: um homem de terno no salão do castelo de Saito. Cartaz pt-BR com a cidade dobrada. Direção: Ariadne e Arthur na escada paradoxal. Ficaram fora o pião, o Limbo, os filhos na praia e a fortaleza na neve. 14 cenas.
- **Cães de Guerra.** Hero: Efraim e David diante do notebook, à noite. Cartaz: o único pt-BR do TMDB. Direção: os dois na escada rolante da feira. A cena 3 é o teste do fuzil na Albânia, disparo sem alvo humano. 7 stills e 1 recorte: 8 cenas.
- **Efeito Borboleta.** Hero: Evan no jantar com a mãe, no começo da faculdade. Cartaz: o único pt-BR do TMDB. Direção: Evan lendo o diário no campus. Três cenas mostram Evan e Kayleigh crianças, sempre em momentos sem abuso: a sala de aula, a janela de Lenny e a mudança. Nada do porão, da filmagem, da dinamite nem do cachorro. 9 stills e 1 recorte: 10 cenas.
- **Onde os Fracos Não Têm Vez.** Hero: Chigurh ao volante, à noite. Cartaz pt-BR com os três rostos e Moss correndo; no letreiro gasto, o til de "NÃO" é pequeno, mas aparece. Direção: o corredor do hotel com um homem de chapéu e maleta ao fundo. A cena 5 mostra Chigurh andando com o cilindro de ar logo antes de matar o motorista, sem a morte no quadro. Sete imagens de momento incerto, que podiam ser do fim, ficaram fora. 14 cenas.
- **Demolição.** Hero: Davis diante da máquina de lanches, com recorte para manter o rosto nas miniaturas. Cartaz pt-BR com "DEMOLIÇÃO" num rasgo da parede, a mesma arte da capa do DVD da Sony. Direção: Davis largado numa cadeira de varanda. A cena 9 mostra Chris, de 15 anos, apontando uma pistola para Davis, que usa colete; não há disparo nem sangue, e o episódio é do meio do filme. Ficaram fora o carrossel, a corrida na praia, as mãos na grade e o bilhete no volante. 14 cenas.

O momento de cada quadro foi deduzido do cenário, do figurino, dos roteiros publicados e das sinopses, sem conferência em vídeo. Os textos não descrevem imagens de momento incerto. Os termos de uso e de atribuição do TMDB não foram revisados; cada arquivo registra a imagem, a página de origem e quem a enviou.

## Textos

Cada filme teve um autor e um revisor independentes. O revisor conferiu cada frase no dossiê e nas fontes e só deixou o que tem duas fontes ou uma fala transcrita. Nada passa da metade do filme sem aviso: os fatos marcados como spoiler no dossiê ficaram de fora. Mudanças que vale registrar:

- **Sisu:** a nota da home sobre o mergulho ficou "Submerso, respira o ar dos inimigos", menos gráfica que o rascunho.
- **Efeito Borboleta:** a revisão tirou a tese de cima do trauma de Kayleigh e a pôs no esquecimento de Evan ("Quem esquece segura a caneta").
- **Onde os Fracos Não Têm Vez:** três trechos que só o roteiro sustentava foram reescritos com o que está no filme. A leitura "Ainda suando" descreve Bell servindo o leite e sentando onde Chigurh sentou, pelo roteiro e pela análise de De Boever citada na Wikipedia; o arquivo da revisão traz uma versão só com o diálogo, se o proprietário preferir.
- **Demolição:** duas frases foram ajustadas à fala exata: a batida corta a conversa, não uma frase de Julia, e Karen admite que Davis "pode ter razão". A nota "Chris atira, e Davis fala em dor boa" descreve a cena do colete, sem a idade do menino.

`tools/checar-textos.mjs` aprovou as 32 sessões.
