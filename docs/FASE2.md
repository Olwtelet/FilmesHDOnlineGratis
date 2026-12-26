# Fase 2: Filmes HD Online Grátis sobre a estrutura da Siena

Este documento registra o modelo editorial, o cadastro de sessões, o mapeamento dos blocos e as decisões de adaptação. A estrutura, as animações e as interações continuam as da réplica; marca, filmes e textos passam a ser do Filmes HD Online Grátis.

Ponto de retorno do código: `backups/pre-fase2-marca.tar.gz` (193 arquivos, sem vídeo, imagem nem áudio). Os binários da Siena retirados do site público ficam em `reference/retirados-fase2/`, fora do que é servido.

## 1. Decisões de arquitetura

| Tema | Decisão | Motivo |
|---|---|---|
| Fonte de dados | Um arquivo por sessão em `src/data/sessoes/<slug>.json`, validado com zod no build | Home, Work, menu e páginas leem o mesmo dado; cadastrar é criar um arquivo |
| Slugs | Os mesmos do site atual, inclusive `the-inheritance-2025` e `truth-treachery-2026` | São a URL pública e a chave do banco que volta na fase de contas |
| Rotas | `/`, `/programacao/`, `/sobre/`, `/contato/`, `/sessoes/<slug>/`, `/cookies/`, `/termos/`, `/privacidade/`, `/rss.xml`. `format: directory`, `trailingSlash: always` | Mantém os links atuais do site no ar. O bundle não conhece rotas; `data-page` e `data-case` continuam |
| Primeiro destaque | Patch em `tools/patch-bundle.mjs`: o giro de entrada de `-60` e `-100` passa a múltiplo de N | Deixa uma só ordem em todas as listas. Rotacionar o DOM punha a próxima sessão na linha 18 do menu |
| Ordem | `<script data-taxi-reload>` inline depois do canvas: roda no primeiro carregamento e em toda navegação Taxi, inclusive do cache, antes de os módulos lerem o DOM | Um script deferido ou um wrapper de `fetch` não vê páginas em cache |
| Relógio | Texto local de São Paulo por `Intl` (`2026-10-31T20:30`), comparado como string | Independe do fuso do visitante e dos dados de fuso no build |
| Fim da sessão | `sessao.fim` explícito vence; sem ele, 00:00 do dia seguinte em São Paulo | Regra do proprietário |
| Sem próxima sessão | Um item-aviso (`data-aviso`) gerado em todas as listas posicionais; o script remove o item quando há sessão futura e o põe em primeiro quando não há | As listas precisam ter o mesmo N e nenhuma data é inventada |
| Aba aberta | Checagem a cada 30 s, em `visibilitychange` e `pageshow`. Rótulos mudam no lugar. Home e Programação recarregam quando a ordem muda: escondida, só na volta; visível, após 20 s sem interação. Abertura ou tutorial na tela, painel aberto, modo CENAS e filtro em uso seguram a recarga. Depois da abertura, os cookies são gravados antes para não repeti-la | Recarregar reinicia o WebGL do zero, sem corrida, e nunca em segundo plano |
| Abertura | "Convergência": uma TV de tubo liga na carta de barras SMPTE, perde o sincronismo, e a imagem que sobe é o nome do site recortado numa parede preta, com três lâmpadas atrás, vermelha, verde e azul. O nome acende com as sete barras dentro e sem o acento, a TV desliga num fio de luz, o fio entra no acento do Á e a luz sai dele em sete barras que dobram no chão. O ENTRAR vem 8,2 s depois do primeiro quadro; uma tecla, um clique ou um toque antes disso leva ao fim. No clique, a câmera mergulha pelo acento e os filmes da home surgem da luz esfriando. É WebGL2 num worker, com reserva em CSS, versão parada para movimento reduzido e trilha opcional. Roteiro, modos e limites em [TEMA.md](TEMA.md#abertura). Um `<video>` vazio continua no HTML porque o `app.js` exige | Pedido do proprietário: a abertura anterior, em CSS, era monótona, e ele queria algo perto do cinema, feito do tema do site. O worker tira a cena de trás da tarefa longa do `app.js` (cerca de 0,5 s). O `app.js` só entrega a função que mostra o botão e a que fecha a camada (`tools/patch-bundle.mjs`); quem sabe a hora é `local-abertura.js`. O fundo preto do `<head>`, a fonte fixada na reserva e o nome que aparece sozinho sem o tema continuam como eram |
| Tutorial | `<video preload="none">` com gravação da home real em WebM e MP4, feita por `npm run tutorial` com a home servida em 4322. Regravar se a home mudar de aparência. Regravado na rodada do cursor, porque mostrava o anel antigo, e de novo em 06/11/2026, quando a home deixou de abrir no aviso "Sem sinal" e passou a destacar Laranja Mecânica: o rolo tem outra ordem e outros vizinhos. Regravado de novo em 09/11/2026, porque a navegação do vídeo mostrava a marca anterior, e em 10/11/2026, na volta ao símbolo preto e branco. A gravação continua parando em O Mistério de Silver Lake, sessão já exibida, para nenhum rótulo envelhecer | O arquivo antigo era uma gravação do site da Siena. Nada do vídeo é pedido antes do `play()`, 2 s depois do ENTER, nem abaixo de 992 px. Mestre e roteiro ficam em `reference/fase2/tutorial/` |
| Marca | O símbolo preto e branco de `reference/brand/simbolo.png`, sem redesenho. `tools/marca.mjs` gera a máscara, com alfa igual à luminância do arquivo (os pretos internos ficam transparentes, como o fundo): `simbolo-mascara-256.webp` no menu, no rodapé e no topo do Sobre, pintada na cor do texto e, no menu, em `difference`; `simbolo-mascara.webp` nas imagens de compartilhamento. `favicon-32.png` e `favicon.svg` são a mesma forma, transparente, com um halo de 1 px no tom contrário; o SVG troca de cor pelo tema do sistema (`prefers-color-scheme`). Os ícones de toque são o arquivo reduzido, opaco. Os três links levam `?v=4`. O cartão da Sala 24 em QUEM FAZ é o mesmo arquivo, recortado | Voltou em 10/11/2026, a pedido do proprietário, depois de um dia com o "A" colorido de `logo.jpg`: o gerador de `d6221a6` reproduz os arquivos de antes byte a byte. A máscara em `difference` dá contraste sobre qualquer fundo. O `?v=4` fura o cache de favicon de quem viu a marca colorida (`v=3`), que o navegador guarda à parte. A marca colorida (`logo.jpg`, `logo-recorte.json`, `simbolo-cor-*`) saiu do repositório e do build, e o teste da marca reprova se um gerador voltar a citá-la |
| Cartão sem programação | Só as barras SMPTE e o texto, sem o quadrado nem o símbolo, nos quatro tamanhos de `sem-sinal-*.webp`, gerados por `tools/marca.mjs`. O símbolo segue pequeno no menu, no rodapé, na página Sobre e no favicon, com o desenho original | O nome e a mensagem são o assunto do cartão |
| Sons | `public/assets/js/local-som.js`, no lugar da classe de som do `app.js`, que ficou sem gatilhos por `tools/patch-bundle.mjs`. Desde 26/12/2026, quatro sons recortados de gravações de televisores por `tools/gerar-sons.mjs`, com as matrizes em `reference/sons/` e a origem de cada gravação em `tools/lib/fontes-som.json`: o seletor de canais no clique dos botões de ação, a tecla do painel ao abrir e ao fechar o menu pelo estado real dos painéis, inclusive a leitura das sessões e o painel de filme da Programação, que abrem por classe, e a chave de força em COM SOM e SEM SOM. Passar o ponteiro não faz som. Só em computador com mouse, e nada é baixado antes da primeira interação. O botão COM SOM / SEM SOM fica na linha do copyright do menu principal, sem acrescentar altura | Os arquivos antigos eram ruído largo, um rasgo de papel até 12 kHz, com 50 a 77 ms de silêncio antes do ataque, e não tinham licença encontrada; dois nunca tocavam, e o do menu tocava em cliques alternados que perdiam o compasso. A escolha de silenciar vale até recarregar a página, na classe do `<html>`, que o Taxi não troca: os textos legais dizem que o site grava dois cookies e não usa armazenamento local. No celular o original já não tocava; agora também não baixa nada |
| Compartilhamento | A imagem padrão, `public/og/padrao-v3.jpg`, gerada por `tools/gerar-og.mjs` (`node tools/gerar-og.mjs padrao` gera só ela) a partir da cena de `tools/lib/og-padrao.html`: uma TV de tubo do começo dos anos 80, ligada numa sala escura, exibe o nome do site como título de abertura de um programa, com rastros nas sete cores da carta, e nenhum outro texto. `padrao.jpg` e `padrao-v2.jpg` recebem a mesma imagem. Cada sessão tem a sua, com a cena, a data, a hora, a sala e o título. A descrição padrão, da home e do RSS, é "Curadoria de cinema e sessões ao vivo no Discord."; as outras páginas e as sessões têm descrição própria | O nome novo fura o cache das redes, que guardam a imagem pela URL, e o antigo continua respondendo. O lema saiu só da arte: segue no painel de leitura do menu, fora das sessões |
| Volta à home | Nenhum `:has()` em `tema-sinal.css`: o estado vem de classes (`html.trailer-aberto`, `.com-principal`, `.com-pequeno`, `.foco-*`) postas por `local-trailer.js` e `local-menu.js`. Cada imagem vira textura uma vez por visita. Filmes e quadros que saem da tela são descartados, e a carga de uma página que já foi trocada é ignorada | Com os 16 `:has()` do tema, a montagem da home gastava segundos em `Document::recalcStyle`. Nenhuma regra sozinha era a culpada. Os 25 do `main.css` original ficam, sem custo mensurável. Sem carregador e sem atraso artificial; números na seção 7 |
| Leituras | Patch no `app.js`: o slider anda sozinho, dentro do próprio `render`, sem outro timer. Para fora da tela, com a aba escondida, durante o arrasto e com o foco de teclado nas setas. Depois de mexer com o ponteiro, volta em 3 s; depois da seta, em 6 s. Janela que mostra um cartão por vez troca a cada 6 s. Com movimento reduzido, só manual. A barra de progresso passa a dar a volta, e "ARRASTE PARA VER" sai | Pedido do proprietário. A cópia do preenchimento em `.fill-bar::before` evita o salto da barra na volta do ciclo |
| Cursor | Retícula em `local-cursor.js` e no bloco 8c do tema: anel, ponto central e uma microbarra SMPTE. Estados de link, arrasto vertical e horizontal, play, setas e aperto, lidos por `closest` de `[data-hitbox]`, `[data-videoplayer]`, `[data-roll]`, `[data-slider]`, `[data-reviews]` e dos links. Em `[data-cursor="hide"]`, onde o `app.js` escondia o cursor antigo, a mira fica sem o rótulo de arrasto. O nó antigo `.cursor-w-out` fica no HTML e não aparece | Um cursor só, sem leitura de layout por movimento, e o laço de quadros para quando o anel alcança o ponto. Fora em toque, movimento reduzido, contraste alto e cores forçadas. Campos de texto mantêm o cursor de texto, e o player do YouTube mantém o dele |
| Canais | Steam sai de dados, ícones e textos. Desde 08/11/2026, o X é `https://x.com/Olwtelet` e o YouTube é `https://www.youtube.com/@Outelet`, e todo e-mail exibido ou em `mailto:` é `filmeshdonlinegratisbr@gmail.com`. A varredura veta `steam` e qualquer outro endereço de X ou de canal do YouTube no build | Os dois endereços responderam 200, com os títulos "Olwtelet (@Olwtelet) / X" e "Olwtelet - YouTube". Os dados de `src/data/site.ts` alimentam rodapé, menus, Contato, páginas legais, Sobre e JSON-LD. Links de trailer não passam por eles |
| Trailer | `iframe` de `youtube-nocookie` montado no clique dentro do diálogo existente e removido ao fechar; controles do próprio YouTube; barra customizada oculta; `body::after` desligado enquanto aberto | A política do YouTube não permite sobreposição; nenhuma requisição antes do clique |
| Saída para o YouTube | Ícone sem texto, junto do X, com nome acessível e o filme escolhido. O clique tira o player na hora e fecha o diálogo | Sem frase na tela. O site não enxerga um player que falhou em outra origem, então não há como mostrar um aviso só quando falha; a saída fica sempre à mão |
| Tamanho do diálogo | A partir de 768 px, encolhe em 16:9 até caber na janela. Em janela larga e baixa o bloco de 80% da largura passava da altura da tela e levava os controles do player, o X e o link junto. Ao mudar o tamanho da janela ou girar o aparelho, o player volta ao centro | Com a rolagem presa, quem girava o celular com o trailer aberto não tinha como voltar |
| Sessão dupla | Uma página, dois trailers, seletor de dois botões fora do player | O `Ia` do bundle aceita um único player |
| Teclado | Menus abrem e fecham com Espaço e Enter. Saem do Tab os painéis fechados, os cartões da home fora da tela e o link do lightbox. Paradas de Tab: home 5, Programação 7, sessão 27, Sobre 21, Contato 5, 404 9, Cookies 20 | Com 21 sessões a home tinha 97 paradas, 92 delas invisíveis |
| Sobre no celular | Até 479 px, título em 11vw e linhas pequenas em 4vw, com `!important` em `tema-sinal.css`: 42,9 e 15,6 px a 390 px | O `main.css` original deixa 15,6 e 7 px, difícil de ler; o site da Siena no ar está igual. Os 15vw e 20 px do `webflow.css` cabem, mas o fim de ONLINE e de CURADORIA some na camisa branca da foto |
| Ouvinte de teclado da Programação | Patch no `app.js`: guarda a referência para conseguir remover o ouvinte ao sair da página | O original criava uma função nova ao remover, e o ouvinte antigo continuava ativo depois de sair |
| Busca | Filtro no painel pequeno do menu, em `<textarea rows=1>` | `Hn` captura todo `input` sob `[data-menu=w]` por posição |
| Imagens | Hospedadas no site, derivadas do TMDB: hero 1920, roll 1600, cartaz 800, cenas 960 e 640 | `or()` não tem `onerror`, CDN externa travaria a página; Work carrega todos os quadros de uma vez |
| Lightbox | Número par de quadros, 14 por sessão, 640 px | O shader quebra a emenda com total ímpar; 14 a 640 px mantém o orçamento de GPU da Siena |
| Galeria | 14 itens por faixa; repete imagens se faltar | Menos de 6 abre buracos; zero derruba a página |
| Slider de leituras | 6 slides por sessão | Cobertura de 100% até 2560 px |
| Rollover dos títulos | Patch no `app.js`: escreve todas as letras e só depois cria as animações | O original forçava estilo e layout por letra. Com 299 letras em 21 títulos, isso virava uma tarefa longa de 4 a 11 s antes do timer do ENTER |
| CSS por filme | As regras `.moon`, `.kafka`, `.my`, `.ana` e `.freud` saem do `main.css` | Nomes dos filmes antigos; nenhuma classe dessas existe mais no HTML |
| Depuração do bundle | A tecla `g` deixa de abrir o painel lil-gui | Painel de desenvolvimento em inglês visível ao público |
| Textos no bundle | `SCROLL` passa a `ROLAR` | Literal único; ver `tools/patch-bundle.mjs`. Desde o cursor do tema o rótulo não aparece: fica porque o `app.js` escreve nele |

## 2. Blocos da Siena e o que entra neles

| Bloco | Conteúdo novo | Observação |
|---|---|---|
| Home, sobrancelha | Estado e data: `PRÓXIMA SESSÃO · 14/11 20:30` | Calculado no navegador, também visível no celular |
| Home, título | Título do filme | `tituloCurto` para a sessão dupla |
| Home, prêmio | Data em destaque e `SÁBADO 20:30 SALA 24` | Sem láurea |
| Home, críticas | 3 notas curatoriais `{ rotulo, frase }` | `<figure>` vazio mantém o parallax do `sg()`. Nada de estrelas nem crítico atribuído |
| Work, Location | `Sessão`: `17/10 20:30` | Mostra as exceções de dia e hora |
| Work, FOOTAGE/POSTER | CENAS / CARTAZ | |
| Menu, ingresso | Título curto, gênero, ano, minutos | |
| Menu, painel de filme | Manchete, direção, curadoria | |
| Menu, painel de caso | Leitura de até 320 caracteres | A meta description é outro campo, `descricao`, de até 155 |
| Caso, créditos | Direção, roteiro, fotografia, música, montagem, produção, elenco | Nomes conferidos com o TMDB |
| Caso, DIRECTOR'S CUT | Retirado | Afirmação falsa e nunca visível |
| Caso, galeria | Cenas sem legenda | O elemento de legenda fica vazio, senão o bundle quebra |
| Caso, críticas | `LEITURAS`: 6 notas `{ rotulo, frase }` da curadoria | Sem atribuição a crítico |
| Caso, prêmios | `FICHA DA SESSÃO`: data, hora, sala, direção, duração, gêneros, sinais | Letreiro derivado do dado, sem logos |
| Caso, investidores | `NA SALA`: sala, Discord, data, aviso de que o site não exibe o filme | O original só mostra `h3`, `h4` e `h5`, mais o link da sala que o tema reabilita |
| Caso, próximo | Próxima na ordem calculada | |
| Sobre, equipe | Curadoria (Olwtelet), com o retrato em pixel art de `reference/brand/goat.png`, e comunidade (Sala 24), com o símbolo do site, `reference/brand/simbolo.png`. Os recortes são gerados por `tools/imagens-quem-faz.mjs`. O retrato vira um pôster mais alto, com o céu da própria imagem estendido para cima, e o painel de imagem dos dois cartões nunca fica mais largo que alto. O enquadramento fica no `tema-sinal.css`, seção 7e | Nenhuma pessoa inventada. O retrato é o que o proprietário enviou em 10/11/2026; o céu acrescentado é feito de retalhos do céu da própria imagem, sem tocar no retrato. O painel muda de forma com a largura, de cerca de 0,38 (992 px) a quadrado, e um recorte simples do quadrado cortava o pompom ou o gorro nos painéis estreitos, de 992 a 1180 px |
| Sobre, colaboradores | Discord, YouTube, X | Bloco já oculto pelo CSS original |
| Contato | E-mail, Discord | Sem telefone nem endereço |
| Rodapé, newsletter | Feed RSS: endereço, botão que copia de verdade, link | Nenhum dado pessoal coletado; nenhum sucesso simulado |

## 3. Funcionalidades do site antigo

| Recurso | Destino | Quando |
|---|---|---|
| Programação | Work em `/programacao/` | Agora |
| Sessões | Estudo de caso em `/sessoes/<slug>/` | Agora |
| Sobre | About em `/sobre/` | Agora |
| RSS | `/rss.xml`, mesmos `guid` | Agora |
| Busca (`busca.json`, paleta) | Filtro do painel pequeno do menu | Agora |
| Regras da sala | Bloco NA SALA | Agora |
| Gêneros e sinais | Filtro do menu e letreiro de cada sessão | Agora |
| Dossiê | Absorvido: a ferramenta de tier list é uma classificação pessoal e conflita com a regra sem pontuação. A leitura crítica passou às páginas de sessão | Agora, sem a ferramenta |
| Mural | Fase de contas e banco. Precisa de `mural_entries` e moderação | Última fase |
| Ranking | Fase de contas e banco; retirar `rating_count` das views | Última fase |
| Favoritos, assistidos, perfil, notas, admin, login | Fase de contas e banco; retirar a nota de 1 a 3 estrelas de `FilmActions`, `LibraryList` e das views | Última fase |
| Rádio (Spotify), Calibração | Fora desta fase; nada depende deles | A decidir |

## 4. Como cadastrar uma sessão

Sem banco de dados: um arquivo por sessão, e a home se reorganiza sozinha quando a data chega.

1. Copie `src/data/sessoes/_modelo.json` para `src/data/sessoes/<slug>.json`. O nome do arquivo é o `slug` e vira a URL `/sessoes/<slug>/`.
2. Preencha data e hora publicadas em `sessao`. Sessão fora do sábado às 20:30 não precisa de nada especial: vale o que estiver no arquivo. Se houver hora de término, acrescente `"fim": "2026-11-08T01:30"`, hora local de São Paulo. Sem esse campo a sessão fica em destaque até a meia-noite de São Paulo.
3. Em `filmes`, um item por filme. Sessão dupla tem dois itens, cada um com sua `hora` e seu trailer. Título de mais de 32 caracteres não cabe no ingresso e pede `tituloCurto`, de até 30.
4. O trailer é o ID do YouTube. Antes de cadastrar, confira se o vídeo toca incorporado: o site usa `youtube-nocookie`.
5. Em `imagens`, aponte para arquivos do TMDB (`{ "tmdb": "abc123.jpg" }`) ou para arquivos seus (`{ "arquivo": "caminho/no/projeto.jpg" }`). Pode haver menos de 14 cenas; o site repete até completar.
6. Em `imagens.topo`, escolha e recorte a imagem da faixa do alto da página da sessão. O campo é obrigatório. O processo está logo abaixo, em "Faixa do topo".
7. Rode:

```bash
npm run imagens
```

```bash
npm run textos
```

```bash
npm run og
```

```bash
npm run build
```

`npm run imagens` baixa e gera as versões em `public/assets/img/sessoes/<slug>/`, e `npm run og` gera o cartão de compartilhamento. O build para com o arquivo e o campo quando há data inexistente, hora inválida, fim antes do início, texto maior que o espaço na tela, campo com nome errado, imagem sem origem ou arquivo de imagem faltando. `npm run textos` confere o que não é estrutura: palavras longas demais para o espaço, vocabulário vetado, frases e rótulos repetidos.

**Faixa do topo.** A imagem do alto da página da sessão não é o `hero`. A faixa vai de 2,3:1 a 5,5:1 no computador, conforme a janela e as linhas do título (quanto mais linhas, mais estreita), e fica em pé no celular e no tablet. Além disso, o `app.js` aumenta a imagem 1,2 vez e a sobe 10% no parallax. Um still 16:9 inteiro mostrava o peito e cortava as cabeças. Por isso cada sessão tem dois recortes:

- `paisagem`, de 2,4:1, para tela deitada;
- `retrato`, de 4:5, para tela em pé, servido por `<picture>` com `media="(orientation: portrait)"`.

Cada um é `{ "tmdb" | "arquivo", "recorte": { "x", "y", "largura", "altura" } }`, em frações da imagem original. Os dois podem vir de stills diferentes. Como escolher:

- **Paisagem.** Na faixa mais estreita (título de 4 linhas numa janela de 2000x825, 5,5:1), aparecem só as linhas de 0,36 a 0,72 do recorte. Com 2 linhas (4,4:1), aparecem as linhas de 0,32 a 0,77. As colunas vão de 0,08 a 0,92. Ponha os olhos perto da metade da altura do recorte. Deixe o rosto fora do quarto esquerdo de cima, onde ficam o logo e o botão Programação, e do canto direito de cima, onde fica o ingresso.
- **Retrato.** No tablet em pé (768x1024), aparecem as linhas de 0,23 a 0,91 do recorte com título de 1 linha, e de 0,31 a 0,79 com 4 linhas. No celular, de 0,17 a 1. Ponha os olhos perto de 45% da altura.
- **Prefira still com o rosto no meio da altura.** Close com a cabeça no alto do quadro não serve: para descer o rosto, o recorte teria de aproximar até perder resolução. Aproximar também aumenta os rostos numa faixa larga. Mantenha o recorte deitado com pelo menos 1.800 px de largura, quando o original permite, e o em pé com pelo menos 900 px de altura.
- **Nada de nudez, sangue ou cena do final**, como nas outras imagens.

`npm run imagens` gera `topo-<largura>.webp` (até 2.560 px) e `topo-retrato-<largura>.webp` (até 1.200 px). Quando o recorte é menor, a maior versão sai na largura do próprio recorte. O srcset é montado com os arquivos que existem. Para conferir sem abrir o site, rode:

```bash
node tools/previa-topo.mjs <slug> --saida=<pasta>
```

A folha simula a faixa que a sessão tem, pelo `linhasTitulo`: janela de 2000x825 e de 1440x900, com as caixas do logo e do ingresso, celular e tablet. Depois de mudar um recorte, regere a sessão. Sem `--forcar`, os arquivos antigos ficam e o recorte novo não aparece:

```bash
node tools/imagens-sessoes.mjs <slug> --forcar
```

A escolha de cada sessão publicada está em `reference/fase2/relatorios/topo-das-sessoes.md`.

Se a sessão nova mudar o estado da home (por exemplo, sai o aviso), o tutorial continua mostrando a home do dia da gravação. Para atualizar, com o site servido em 4322:

```bash
npm run tutorial
```

O campo `classificacao` é obrigatório em cada filme: a idade recomendada (L, 10, 12, 14, 16 ou 18), que a ficha mostra como "Classificação etária". O critério é o de `reference/fase2/relatorios/classificacao-etaria.md`:
- Primeiro, a portaria no DOU.
- Na falta dela, a classificação publicada para o Brasil em fonte pública sem login, conferida em mais de uma página do filme certo.
- Classificação americana ou de outro país nunca vira idade brasileira.
- Selo com a letra A é autoclassificação da plataforma.
- Com fontes divergentes e versão indefinida, vale a mais restritiva.

Registre no relatório o valor, a URL, a modalidade e a data da consulta. `linhasTitulo` é o número de linhas do título no herói da página; sem ele, a página mostra só o fio de cima e o de baixo.

Para a voz editorial, ver os campos de `texto` no modelo e as sessões já publicadas: tese crítica própria do filme, sem sinopse, superlativo, crítico citado, prêmio, bastidor ou promessa de streaming, e sem revelar o final.

## 5. Correções de dados

Inventário: 21 sessões e 22 filmes, a contagem que a Programação mostrava em 31/10/2026, com 0 divergências entre o site no ar, o repositório antigo e o RSS. O relatório completo está em `reference/fase2/relatorios/catalog.md`, e os créditos das imagens em `images-credits.md`, na mesma pasta.

O que mudou em relação ao que estava publicado:

| Sessão | Publicado | Agora | Fonte |
|---|---|---|---|
| `the-inheritance-2025` | Dan Berk e Robert Olsen, 2025, 99 min | John Patton Ford, 2026, 105 min | O enredo e o personagem Becket Redfellow, do próprio texto publicado, são de *How to Make a Killing* |
| `the-running-man-2026` | 137 min; classificação 16 | 133 min; 18 | Várias salas; Portaria 2.204/2025 no Diário Oficial |
| `obsession-2026` | 108 min | 109 min | Fontes dão 108 ou 109; vale o TMDB |
| `what-you-wish-for-2023` | 102 min | 101 min | TMDB |
| `the-long-walk-2025` | Classificação 16; o texto falava em 100 caminhantes | 18; 50 caminhantes, um por estado | Portaria 1.498/2025; Wikipedia |
| `vivarium-2019` | Classificação 14 | 16 | Portaria 1.405/2022 |
| `ready-or-not-double-feature-2026` | Sem classificação; fim calculado em 22:53 | 18 nos dois filmes; sem fim explícito | Portarias 963/2023 e 469/2026. O fim calculado errava: ignorava o intervalo entre os filmes |
| `truth-treachery-2026` | Sinal "clássico" | Sinal retirado | Filme de 2025 |

Lembrete: os slugs `truth-treachery-2026` (o filme se chama *Truth & Treason*) e `the-inheritance-2025` continuam errados de propósito, porque são a URL pública e a chave do banco.

Não copiado do site antigo: `:contentReference[oaicite:0]`, visível na sessão dupla, e as cercas de código soltas em 5 arquivos.

## 6. Catálogo publicado

32 sessões, 33 filmes. A sessão dupla é uma página com dois trailers: 19:30 e 21:30. Em 06/11/2026 entraram quatro sessões de sábado às 20:30 (linhas 22 a 25), e a home deixou de abrir no aviso: destaca Laranja Mecânica e avança sozinha à meia-noite de São Paulo depois de cada sessão, para Eles Vivem em 15/11, Entrevista com o Demônio em 22/11 e Rocky: Um Lutador em 06/12. Não há sessão em 07/11 nem em 28/11; nesses sábados segue em destaque a próxima. Em 10/12/2026 entraram mais sete sessões de sábado às 20:30 (linhas 26 a 32), uma por sábado de 19/12/2026 a 30/01/2027, sem sábado vago: a home passa a Advogado do Diabo na virada de 13/12 e segue avançando a cada domingo. A partir de 31/01/2027 às 00:00, se nenhuma outra for cadastrada, a home volta ao aviso "Sem sinal".

| # | Data | Hora | Sessão | Direção | Min | Idade | Slug |
|---:|---|---|---|---|---:|---|---|
| 1 | 18/04/2026 sáb | 20:30 | The Long Walk (2025) | Francis Lawrence | 108 | 18 | `the-long-walk-2025` |
| 2 | 25/04/2026 sáb | 20:30 | The Running Man (2025) | Edgar Wright | 133 | 18 | `the-running-man-2026` |
| 3 | 13/06/2026 sáb | 20:30 | Vivarium (2019) | Lorcan Finnegan | 97 | 16 | `vivarium-2019` |
| 4 | 27/06/2026 sáb | 20:30 | Bastardos Inglórios (2009) | Quentin Tarantino | 153 | 18 | `inglourious-basterds-2009` |
| 5 | 30/06/2026 ter | 20:30 | The Menu (2022) | Mark Mylod | 107 | 16 | `the-menu-2022` |
| 6 | 02/07/2026 qui | 20:30 | Obsessão (2025) | Curry Barker | 109 | 18 | `obsession-2026` |
| 7 | 04/07/2026 sáb | 20:30 | V de Vingança (2005) | James McTeigue | 132 | 16 | `v-for-vendetta-2005` |
| 8 | 11/07/2026 sáb | 20:30 | O Senhor das Armas (2005) | Andrew Niccol | 122 | 16 | `lord-of-war-2005` |
| 9 | 16/07/2026 qui | 20:30 | Aquilo que Você Deseja (2023) | Nicholas Tomnay | 101 | 18 | `what-you-wish-for-2023` |
| 10 | 18/07/2026 sáb | 20:30 | Bugonia (2025) | Yorgos Lanthimos | 118 | 18 | `bugonia-2025` |
| 11 | 25/07/2026 sáb | 19:30 | Casamento Sangrento + Casamento Sangrento: A Viúva (2019 + 2026) | Bettinelli-Olpin & Gillett | 95 + 108 | 18 | `ready-or-not-double-feature-2026` |
| 12 | 08/08/2026 sáb | 20:30 | Verdade e Traição (2025) | Matt Whitaker | 121 | 16 | `truth-treachery-2026` |
| 13 | 15/08/2026 sáb | 20:30 | Manual Prático da Vingança Lucrativa (2026) | John Patton Ford | 105 | 16 | `the-inheritance-2025` |
| 14 | 22/08/2026 sáb | 20:30 | Sem Limites (2011) | Neil Burger | 105 | 14 | `limitless-2011` |
| 15 | 29/08/2026 sáb | 20:30 | De Olhos Bem Fechados (1999) | Stanley Kubrick | 159 | 18 | `eyes-wide-shut-1999` |
| 16 | 05/09/2026 sáb | 20:30 | Django Livre (2012) | Quentin Tarantino | 165 | 16 | `django-unchained-2012` |
| 17 | 19/09/2026 sáb | 20:30 | Doutor Sono (2019) | Mike Flanagan | 152 | 16 | `doctor-sleep-2019` |
| 18 | 26/09/2026 sáb | 20:30 | O Mistério de Silver Lake (2018) | David Robert Mitchell | 139 | 18 | `under-the-silver-lake-2018` |
| 19 | 17/10/2026 sáb | 20:30 | O Lagosta (2015) | Yorgos Lanthimos | 119 | 16 | `the-lobster-2015` |
| 20 | 24/10/2026 sáb | 20:30 | Pulp Fiction: Tempo de Violência (1994) | Quentin Tarantino | 154 | 18 | `pulp-fiction-1994` |
| 21 | 31/10/2026 sáb | 20:30 | Os Oito Odiados (2015) | Quentin Tarantino | 168 | 18 | `the-hateful-eight-2015` |
| 22 | 14/11/2026 sáb | 20:30 | Laranja Mecânica (1971) | Stanley Kubrick | 136 | 18 | `a-clockwork-orange-1971` |
| 23 | 21/11/2026 sáb | 20:30 | Eles Vivem (1988) | John Carpenter | 94 | 14 | `they-live-1988` |
| 24 | 05/12/2026 sáb | 20:30 | Entrevista com o Demônio (2023) | Cameron Cairnes & Colin Cairnes | 93 | 16 | `late-night-with-the-devil-2023` |
| 25 | 12/12/2026 sáb | 20:30 | Rocky: Um Lutador (1976) | John G. Avildsen | 119 | 12 | `rocky-1976` |
| 26 | 19/12/2026 sáb | 20:30 | Advogado do Diabo (1997) | Taylor Hackford | 144 | 18 | `the-devils-advocate-1997` |
| 27 | 26/12/2026 sáb | 20:30 | Sisu: Uma História de Determinação (2022) | Jalmari Helander | 91 | 16 | `sisu-2022` |
| 28 | 02/01/2027 sáb | 20:30 | A Origem (2010) | Christopher Nolan | 148 | 14 | `inception-2010` |
| 29 | 09/01/2027 sáb | 20:30 | Cães de Guerra (2016) | Todd Phillips | 114 | 16 | `war-dogs-2016` |
| 30 | 16/01/2027 sáb | 20:30 | Efeito Borboleta (2004) | Eric Bress & J. Mackye Gruber | 113 | 16 | `the-butterfly-effect-2004` |
| 31 | 23/01/2027 sáb | 20:30 | Onde os Fracos Não Têm Vez (2007) | Joel Coen & Ethan Coen | 122 | 16 | `no-country-for-old-men-2007` |
| 32 | 30/01/2027 sáb | 20:30 | Demolição (2015) | Jean-Marc Vallée | 101 | 16 | `demolition-2015` |

Exceções ao sábado às 20:30: `the-menu-2022` (terça), `obsession-2026` e `what-you-wish-for-2023` (quinta), `ready-or-not-double-feature-2026` (19:30). Nenhuma sessão tem fim explícito publicado, então todas valem até a meia-noite de São Paulo.

**Sessões de novembro e dezembro de 2026.** Fatos, créditos, imagens e trailers com as fontes de cada um estão em `reference/fase2/relatorios/sessoes-2026-11.md`, e os dados da pesquisa, com todas as URLs, em `reference/fase2/relatorios/sessoes-2026-11/`. Cada ficha teve duas checagens independentes. Decisões desta entrada:

- **Ano de Entrevista com o Demônio: 2023.** O filme estreou no SXSW em 10/03/2023 e foi lançado nos cinemas em 2024 (EUA em 22/03, Brasil em 04/07, pela Diamond Films). O catálogo mostra o ano da primeira exibição pública, como em V de Vingança (2005, lançado em 2006), Obsessão (2025, lançado em 2026) e Aquilo que Você Deseja (2023, lançado em 2024). A portaria brasileira de classificação também registra 2023. O TMDB mostra 2024, pela data comercial. Nos outros três o ano não muda por nenhum critério: 1971, 1988 e 1976.
- **Classificação etária em todos os filmes, desde 08/11/2026.** O campo `classificacao` é a idade recomendada e é obrigatório. Seis filmes têm portaria no DOU, entre eles Entrevista com o Demônio (16, Portaria CPCIND/SENAJUS/MJSP nº 1.096/2024, DOU de 05/06/2024). Os outros vêm de fontes públicas brasileiras sem login: plataformas, exibidores, instituições culturais e os certificados brasileiros do IMDb, conferidos entre si. Na busca de 07/11/2026 no DOU, refeita no navegador, não apareceu portaria de Laranja Mecânica, Eles Vivem nem Rocky: "Laranja Mecânica" só trouxe um clube, uma associação e um festival com esse nome, e o controle "Late Night With The Devil" achou as duas portarias de Entrevista com o Demônio. Os três ficaram assim: Eles Vivem 14, do Instituto Moreira Salles; Rocky: Um Lutador 12, da Apple TV Brasil, sem a letra A; e Laranja Mecânica 18, a indicação mais restritiva, da Apple TV Brasil (A18, autoclassificação da plataforma), porque as fontes brasileiras se dividem entre 16 e 18 e a versão da sessão não está definida. Aquilo que Você Deseja passou de 16, sem fonte pública, para 18, o selo A18 do Prime Video. Fontes, divergências e a decisão de Laranja Mecânica em `reference/fase2/relatorios/classificacao-etaria.md`.
- **Créditos com nome que não é o da tela.** A música de Laranja Mecânica sai como Wendy Carlos, nome atual, e o crédito de 1971 é Walter Carlos. O roteiro de Eles Vivem sai como "John Carpenter (como Frank Armitage)", o pseudônimo da tela. Em Entrevista com o Demônio a menina é só "Lilly", como o filme a chama; o sobrenome D'Abo das bases não é dito em cena. Em Rocky, Adrian, Paulie e Mickey saem sem os sobrenomes, que o filme não diz. O promotor sai só como Jergens, como no crédito da tela, porque o filme lhe dá dois primeiros nomes, George e Miles.
- **Imagens.** Nada com nudez, violência sexual ou o final. Sangue, só um fio no lábio de Nada na briga do beco de Eles Vivem (cena 14), que quase não se vê a 960 px; a troca sem sangue está anotada no relatório. Em Laranja Mecânica, nada do bar Korova nem a arte do triângulo, que tem uma figura nua. O hero de Laranja Mecânica é o close de Alex, de fundo escuro: com o túnel dos quatro drugues, a primeira escolha, o rótulo da sessão e o título caíam sobre a luz branca no cartão da home no celular, e o rótulo sumia. O túnel ficou no painel da direção. Entrevista com o Demônio tem só 6 cenas aproveitáveis sem letreiro no TMDB. Das outras 8 sem letreiro, 5 são arte promocional, uma é montagem e duas são o mesmo grito de Jack, de contexto não confirmado. A galeria leva as 6 e 3 recortes delas, e o site repete até 14. O cartaz de Rocky é a capa do DVD brasileiro de 25 anos, com "ROCKY" e, abaixo, "UM LUTADOR"; o cartaz principal em português do TMDB mostra o abraço do final.
- **Trailers** de canal oficial: Warner Bros. Entertainment (Laranja Mecânica, trailer do lançamento em 4K, em inglês), Shout! Studios (Eles Vivem, trailer da edição de colecionador, em inglês), Diamond Films Brasil (Entrevista com o Demônio, legendado) e Amazon MGM Studios (Rocky, em inglês). Nenhum trailer brasileiro oficial foi achado para os três mais antigos.

**Sessões de dezembro de 2026 e janeiro de 2027.** Fatos, créditos, imagens, trailers e textos com as fontes estão em `reference/fase2/relatorios/sessoes-2026-12.md`, e os dados da pesquisa, com todas as URLs, em `reference/fase2/relatorios/sessoes-2026-12/`. Cada ficha teve uma verificação independente, e cada texto, uma revisão independente. Decisões desta entrada:

- **Datas.** O proprietário corrigiu a própria lista: Entrevista com o Demônio já estava em 05/12 e não entra de novo, e cada filme seguinte subiu uma data. A lista dava 2026 para 23/01 e 30/01; essas duas sessões, que vêm depois de 16/01/2027, ficaram em 2027. Cães de Guerra é War Dogs (2016).
- **Ano.** Sisu sai como 2022 (Festival de Toronto, 09/09/2022; cinema na Finlândia em 2023) e Demolição como 2015 (abertura do Festival de Toronto, 10/09/2015; EUA em 2016), pela primeira exibição pública, como Entrevista com o Demônio. Os outros cinco não mudam por nenhum critério.
- **Classificação.** Nenhuma portaria pôde ser consultada: o in.gov.br redirecionou toda busca do DOU para a página inicial da Imprensa Nacional. Os sete valores são indicações de plataformas brasileiras, com pelo menos duas fontes do filme certo: Advogado do Diabo 18; A Origem 14; os outros cinco 16. O de Sisu é o selo A16, autoclassificação. Fontes em `reference/fase2/relatorios/classificacao-etaria.md`, linhas 27 a 33.
- **Créditos.** Ariadne, de A Origem, sai como Elliot Page, nome atual, como Wendy Carlos. Em Demolição a montagem, do próprio Vallée com o pseudônimo Jay M. Glen, saiu por repetir a direção, como em Entrevista com o Demônio, e o filme não tem compositor creditado. Os Coen saem na ordem do registro do Oscar: Joel e Ethan. Efeito Borboleta usa a duração e a idade da versão de cinema (113 min).
- **Imagens.** Nada com nudez, sangue em destaque ou o final. Em Sisu, todo quadro com os soldados alemães mostra insígnia das SS legível, e por isso nenhuma cena mostra os alemães. Em Efeito Borboleta, as cenas com as crianças são só de momentos sem abuso. Em Demolição, a cena 9 mostra Chris apontando uma pistola para Davis, que usa colete, sem disparo nem sangue. Advogado do Diabo, Sisu, Cães de Guerra e Efeito Borboleta têm de 8 a 10 cenas, porque o TMDB não tem mais stills aceitáveis.
- **Trailers.** Efeito Borboleta usa o Rotten Tomatoes Classic Trailers, segunda exceção ao canal oficial depois de O Senhor das Armas, porque não há upload de estúdio nem de distribuidora. Sisu usa o trailer da Sony britânica, em inglês: o único oficial em português é da HBO Max, com a data de estreia na plataforma e chamada de assinatura no cartão. O de Advogado do Diabo é o oficial da Warner, em 270p. A Origem e Cães de Guerra têm trailer legendado da Warner Bros. Pictures Brasil.

## 7. Evidência dos testes

Rodada de 02/11/2026, contra o build de produção. Sem janela no Edge, salvo indicação. Jogo aberto registrado em todas as medições de tempo e de janela real, desde as 14:51; o Wallpaper Engine foi anotado ligado às 14:51, e depois essa condição não foi registrada. Depois da bateria principal mudaram o foco do player, o aperto das letras da abertura, o `data-cursor` e duas regras só abaixo de 360 px. Foram repetidos varredura, identidade, teclado, controles, saída, sessão dupla, mouse, abertura e janelas reais, e Páginas a 320 px e nas páginas legais. Os demais resultados são da bateria principal.

| Verificação | Resultado | Observação |
|---|---|---|
| `tools/testes/varredura.mjs` | Nenhum achado | Siena, Steam, filmes antigos, estrelas, promessas, links internos, imagens, metadados |
| `tools/checar-textos.mjs` | 21 sessões dentro dos limites | |
| `tools/testes/identidade.mjs` | 254 de 254 | Tabela de larguras abaixo. Conta as letras da abertura por imagem: 20 letras e o acento, sem nenhuma encostada. No Chrome real, com a aba escondida: 0 quadros e 0 px em 9 s, e na volta o cartão desliza no máximo 29 px por quadro |
| `tools/testes/volta-home.mjs`, **Chrome e Brave reais, com janela** | 24 de 24 | Medição na subseção abaixo |
| `tools/testes/ordem.mjs` | 47 de 47 | Antes, durante e depois da sessão, exceções, virada do dia, duas futuras, nenhuma futura, fusos, término explícito, aba aberta, escondida, CENAS e ENTER na tela |
| `tools/testes/interacoes.mjs` | 475 de 475 | Teclado, menus, filtro, toque, cadeia de navegação. Teclado e mouse também a 1920 px (212 de 212), toque também a 320 px (24 de 24), e mouse repetido a 1440 px depois do cursor (74 de 74) |
| `tools/testes/trailers.mjs` | 773 checagens, nenhuma falha | Os 22 trailers tocam pelo clique real, com som (85), oEmbed (22), nada externo antes do clique (18), saída para o YouTube (18), geometria em 15 janelas (30), celular deitado (34), sessão dupla (38), YouTube bloqueado (90), fechar (288), repetir (106), teclado (25), controles (19) |
| `tools/testes/paginas.mjs` | 3.295 de 3.295 | 7 tamanhos, de 360x640 a 1920x1080, com sessão futura, aviso e títulos longos, mais dados, links, marca e menus. Depois, 320x568 inteiro (831 de 831) e Contato e páginas legais em 5 tamanhos (817 de 817), com as duas correções abaixo |
| `tools/testes/abertura.mjs` | 21 de 21 | Tempos, quadros, 5 caminhos de falha (máscara, textura, `app.js` bloqueado, movimento reduzido, sem WebGL), visita de volta, nenhum vídeo antes do ENTER |
| `tools/testes/janela-real.mjs`, **Chrome e Brave reais, com janela** | 87 de 87 | 8 visitas por navegador a 1440 e 1536 px, limpa e com cache: a abertura anima, a home abre, o tutorial toca sem parar, a seta troca o filme, console limpo. Trailer de Bugonia toca pelo clique, Escape fecha, o ícone abre o filme no YouTube e, de volta à aba, o diálogo está fechado e a página rola. 2 de 16 visitas, em rajada, ficaram de fora com a janela sem desenhar |
| Tutorial | 40 de 40 no Edge e no Chrome | Rodada anterior à formatação. Vídeo só depois do ENTER, nada no celular |
| Revisão de código | 19 achados, 0 bloqueios | Rodada anterior. Corrigidos: datas e limites no zod, aba escondida, CENAS, abertura na tela, máscara, canonical da 404, JSON-LD |
| Revisão visual | Folhas de home, Programação, menus, sessões e Sobre vistas uma a uma | Desktop e celular, títulos curtos e longos, com sessão futura e com aviso |

**Tempos da abertura nova contra a anterior, em ms (mediana).** Os dois builds um logo depois do outro, duas vezes, em janelas reais a 1440 px, com jogo aberto. Fora as visitas com a janela sem desenhar. Medido antes de tirar o aperto das letras, que é só CSS; os tempos depois disso estão logo abaixo.

| Onde | ENTER, visita limpa | ENTER, com cache | Home depois do clique, limpa e com cache | Tarefa longa, limpa e com cache |
|---|---:|---:|---:|---:|
| Chrome, anterior, n=4 | 4.000 | 3.786 | 1.727 e 1.735 | 1.924 e 2.373 |
| Chrome, abertura nova, n=3 | 4.051 | 3.688 | 1.712 e 1.699 | 506 e 452 |
| Brave, anterior, n=4 | 4.029 | 3.842 | 1.722 e 1.731 | 2.056 e 2.431 |
| Brave, abertura nova, n=3 | 4.019 | 3.727 | 1.722 e 1.703 | 458 e 370 |

Na visita limpa, a diferença do ENTER fica dentro da variação entre visitas. Com cache, a abertura nova ficou cerca de 100 ms mais rápida, sem sobreposição entre as visitas. Em nenhum caso o ENTER piorou fora da variação. A tarefa longa cai de cerca de 2 s para cerca de 0,5 s entre os dois builds; a parte do `:has()` nessa queda não foi medida isoladamente na primeira visita.

Depois de tirar o aperto das letras, sem o build anterior ao lado: Edge sem janela, n=8, ENTER 3.765 e 3.786 ms (limpa e com cache), dentro da referência de ±50 ms, e home 1.684 ms nas duas. Chrome com janela, n=4, ENTER 3.936 e 3.768 ms, home 1.693 e 1.692 ms. Brave com janela, n=3, ENTER 4.000 e 3.998 ms, home 1.698 e 1.691 ms. O Brave com cache oscilou de 3.686 a 4.010 ms, faixa mais larga que nas corridas anteriores (3.703 a 3.776 ms). A maior tarefa longa de cada grupo ficou de 411 a 465 ms.

**O que rodou em cada largura.** Janela real só onde a coluna diz; o resto é Edge sem janela.

| Estado | 320 | 390 | 820 | 1440 | 1920 |
|---|---|---|---|---|---|
| Abertura, cartão, trailer e sessão dupla | sim | sim | sim | sim | sim |
| Páginas de filme, com corte de texto e menus | sim | sim | sim | sim | sim |
| Leituras: anda, sem salto, barra | sim | sim | sim | sim | sim |
| Leituras: o toque assume | sim | sim | sim | não se aplica | não se aplica |
| Leituras: o mouse assume, foco nas setas, ciclo inteiro | não se aplica | não se aplica | não se aplica | sim | não |
| Links sociais: rodapé e menu, com clique real | sim | sim | sim | sim | sim |
| Ida e volta à home: duas viagens e o rolo respondendo | sim | sim | sim | sim | sim |
| Pausa da volta à home medida, em janela real | não | não | não | sim | não |
| Cursor | desligado | desligado | desligado | sim | sim |
| Teclado, ícone do trailer pelo teclado, mouse | não se aplica | não se aplica | não se aplica | sim | sim |
| Toque | sim | sim | sim | não se aplica | não se aplica |
| Aba escondida, em janela real | não | sim | não | sim | não |

**Correções que só o teste a 320 px mostrou.** O e-mail do Contato passava 5,5 px da caixa que o recorta e agora cabe, com menos espaço entre as letras abaixo de 360 px. Na Privacidade, "ARMAZENAMENTO", com corpo fixo, alargava o bloco 3,7 px além da janela, e o título passa a 11vw abaixo de 360 px.

**Rodada anterior, PC parado havia mais de 2 horas**, sem jogo aberto, com a abertura antiga.

| Onde | ENTER, visita limpa | ENTER, com cache | Home depois do clique, limpa e com cache |
|---|---:|---:|---:|
| Edge sem janela, n=8 | 3.703 | 3.716 | 1.717 e 1.716 |
| Chrome com janela, n=4 | 3.853 | 3.655 | 1.712 e 1.717 |
| Brave com janela, n=4 | 3.854 | 3.695 | 1.715 e 1.719 |
| Site original da Siena, no ar, Edge sem janela, n=6 | 3.913 | 3.736 | 1.710 e 1.713 |

O ENTER é um timer fixo de 3,5 s, contado desde que o `app.js` começa a rodar (230 a 490 ms depois da navegação, nas 60 visitas abaixo). Em 60 visitas perfiladas com a abertura nova, 30 no Edge e 30 no Chrome, com jogo aberto, o timer atrasou no máximo 6 ms, a espera do quadro seguinte foi de no máximo 7 ms, e a preparação terminou de 2,75 a 3,3 s antes do timer, nunca depois. A referência antiga de 1.838 ms até a home era de antes da formatação do PC: o site original, medido agora, dá o mesmo valor deste site.

### Sons e trilha com gravações, 26/12/2026

Pedido do proprietário: os sons estavam toscos, genéricos e com cara de feitos por IA; ele queria uma sonoridade excelente, que combinasse com a estética e tivesse personalidade.

**O que estava errado.** Nenhum dos sete arquivos tinha uma gravação: eram senos, ruído filtrado e dentes de serra. No realce do hover, 90% da energia cabia em 35 Hz de banda. A trilha imitava piano, cordas e vidro, quase nada dela passava de 5 kHz, e a forma era a de um trailer genérico: respiro invertido, grave de impacto, arpejo e cauda longa artificial. O mesmo gesto tocava sempre a mesma amostra.

**O que mudou.**
- **Matéria.** Tudo passou a sair de gravações: televisores e chaves do Freesound e instrumentos do VSCO 2 Community Edition, em CC0 1.0, e a acústica medida de um teatro, do OpenAIR, em CC BY 4.0. O crédito está em `/termos/`, no `LICENSE` e em `tools/lib/fontes-som.json`.
- **Interface.** O clique é o seletor de canais de uma TV Sharp dos anos 70, com sete giros em ordem. Abrir e fechar o menu é uma tecla de painel apertada e solta. COM SOM e SEM SOM, que eram mudos, são a chave da Sharp. O hover deixou de ter som.
- **Trilha.** Uma orquestra que afina pelo tom da TV. O conceito está em [TEMA.md](TEMA.md#abertura). Os tempos da imagem não mudaram.
- **ENTRAR.** Tocava dois sons quando os efeitos já estavam carregados. Agora a chave da TV responde ao clique e a música segue a imagem. Pelo teclado, sem trilha ligada, ele soa como os outros botões.
- **SEM SOM** também corta a música da saída, que antes seguia até o fim.
- Os arquivos têm nomes novos, porque `/assets/audio` fica um dia no cache. Os sintetizados foram para `reference/retirados-fase2/assets/audio-sintese/`, fora do git, e continuam no histórico dele.

**Revisão.** Três agentes independentes: código, áudio por medida e licenças. Os achados de peso foram corrigidos, e dois viraram conferência do gerador. Os principais:
- a sala saía 10 dB mais alta do que o número pedia, porque a resposta do teatro é grave, e a trilha era quase só reverberação;
- o acento só chegava ao máximo 0,22 s depois da imagem; agora em 40 ms está a menos de 3 dB dele;
- os sete giros das barras não se ouviam; agora cada um sobe pelo menos 2 dB no agudo;
- a cópia do som que passa pelo alto-falante da TV saía com a fase virada e cancelava a nota das violas na entrada do verde;
- o ENTRAR pelo teclado tinha ficado mudo.

| Verificação | Resultado | Observação |
|---|---|---|
| `interacoes.mjs`, som | 31 de 31 | Hover mudo, tomadas que se revezam, a chave que soa 343 ms antes do silêncio |
| `interacoes.mjs`, peso e mouse | 18 de 18 e 74 de 74 | |
| `paginas.mjs`, Termos | 950 de 950 | Com o crédito novo |
| `varredura.mjs` e `checar-textos.mjs` | Nenhum achado | |
| `abertura.mjs --partes=gestos --fila` | 23 de 23 | Na versão final, com um jogo aberto: trava a 11 e -6 ms da imagem, luz cheia a 5 ms, chave do ENTRAR 39 ms depois do clique. A opção `--fila`, nova, roda um caso por vez: todos juntos, nesta carga, a cena caía na reserva em CSS e a suíte reprovava |
| Som contra a imagem, depois das correções, com o jogo aberto, uma página por vez | Trava de 0 a 14 ms; chave do ENTRAR de 23 a 55 ms depois do clique | A luz cheia variou de -9 a 27 ms em cinco visitas, alternadas com a versão anterior, que variou de -92 a 11 ms. Em três visitas soltas, antes disso, deu 0, -70 e -197 ms: é a cena que perde quadros |
| Interface, medida em arquivo | 80% da energia em 12 a 44 faixas de 25 Hz | Os sons antigos davam 1, 2, 1 e 10. Impacto em 6 ms, e menos de 1 LU perdido em alto-falante de notebook |
| Trilha, medida em arquivo | -21,2 LUFS, pico real de -1,7 dBTP | A trava fica 11,6 LU acima do que vem antes, e 9,7 em alto-falante pequeno |
| MP3 decodificado no Chrome | 11,0 ms de atraso em todos | É o que o código desconta |
| Peso | 147 KB a interface e 445 KB a trilha | Só depois de um gesto, em computador com mouse. Antes, 37 e 351 KB |

**Aprovação.** O trabalho foi feito por medida, espectrograma e descrição das gravações, sem escuta. O proprietário aprovou em 26/12/2026, depois de receber a página `reference/sons/escuta.html` (fora do git), com o antes e o depois de cada som.

**O que não foi verificado nesta parte.** Safari, Firefox e aparelhos reais. `interacoes.mjs --secao=cadeia`, `identidade.mjs`, `janela-real.mjs` e `trailers.mjs` não rodaram, porque nada que eles cobrem mudou. As 12 gravações do Freesound só existem nesta máquina, em `reference/sons/fontes/`: se um autor apagar a dele, os geradores deixam de rodar, mas os MP3 e as matrizes estão no git.

### Imagem do link com cara de programa antigo, 25/12/2026

Pedido do proprietário: a arte que aparece quando ele manda o link devia seguir a estética do site, parecer um programa antigo dos anos 80 e funcionar no Discord e em qualquer outro aplicativo.

**O que mudou.**
- **A arte.** Três direções foram desenhadas e comparadas nos tamanhos reais: o título voando com rastro de luz, o aparelho de TV e uma cartela com faixa de cores. A crítica empatou, porque o aparelho se reconhece mais rápido no cartão pequeno e o título é o que mais parece um programa. A escolhida junta os dois. A cartela saiu porque o feixe branco com as cores ainda lembrava a capa do disco do Pink Floyd.
- **O corte.** Na arte anterior, o quadrado que o WhatsApp recorta do centro cortava o símbolo e o nome. Agora o nome vai de x = 362 a 846, dentro dos 630 px centrais.
- **O símbolo** saiu desta imagem: no aparelho pareceria logotipo de fabricante. Ele continua nas imagens das sessões, que não foram regeradas.
- **Metas.** Entraram `og:image:type` e `twitter:image:alt`, e o texto alternativo descreve a arte nova. A imagem tem endereço novo, `/og/padrao-v3.jpg`; os dois antigos respondem com a mesma imagem.
- `node tools/gerar-og.mjs <slug>` gera só aquela sessão. Antes refazia também a padrão, que agora leva meio minuto e pede placa de vídeo.

| Verificação | Resultado | Observação |
|---|---|---|
| `npm run build` | Passou | |
| `paginas.mjs`, partes dados e marca | 771 de 771 | Endereço, tipo e texto alternativo nas metas; os três nomes com a mesma imagem; até 280 KB; nome no centro e nenhum outro texto claro |
| `varredura.mjs` | Nenhum achado | |
| Prova nos cartões | Conferida | Simulação de Discord a 400 px, WhatsApp (cartão e miniatura quadrada de 80 px), X em 2:1, Telegram, iMessage, 200 e 120 px. O nome se lê em todos |
| Linhas de varredura | Sem batimento | A variação dentro de uma haste branca fica entre 1 e 3 níveis de 324 a 1200 px |
| Robôs dos aplicativos | 200 em todos, antes da troca | Discord, WhatsApp, Facebook, X, Telegram e Slack, pelo nome de cada um, na página e na imagem do site publicado |

**O que não foi verificado nesta parte.** Os cartões foram simulados: nenhum link foi enviado de verdade. Aplicativos que já guardaram o cartão antigo podem mostrá-lo até renovar o cache.

### Abertura "Convergência", segunda versão, 23/12/2026

Pedido do proprietário, depois de aprovar a primeira: mais cara de TV antiga e de barras SMPTE, um final inspirado no prisma, "do nosso jeito", e uma trilha melhor. Só a abertura mudou.

**O que mudou.**
- **TV.** A abertura começa com um tubo 4:3 que liga na carta de barras inteira, perde o sincronismo e rola para a sala vermelha. O nome acende com as sete barras dentro, e a TV desliga num fio de luz.
- **Final.** O fio entra no acento do Á e a luz sai dele em sete barras chapadas, que dobram no chão até virar a carta. No clique, elas se abrem numa roda de cores antes do branco.
- **Trilha.** Era sintetizada na hora, em Web Audio. Agora é composta por `tools/gerar-trilha.mjs`, na mesma grade de tempo da imagem, e servida em três MP3 (351 KB ao todo, só depois de um gesto com som). O conceito está em [TEMA.md](TEMA.md#abertura).
- **Reserva em CSS e movimento reduzido** terminam com as mesmas barras.
- Com a tela em pé, a cena recebe da página a altura do ENTRAR e pousa as barras acima dele. Antes disso, em tablets e celulares baixos, elas passavam por trás do botão.
- Quando a janela cresce mais de uma vez e meia com a cena parada, o nível de qualidade é medido de novo.
- `tools/gerar-sons.mjs` passou a usar o codificador comum de `tools/lib/mp3.mjs`. Os quatro sons saem idênticos aos publicados, byte a byte.

| Verificação | Resultado | Observação |
|---|---|---|
| `abertura.mjs`, Edge sem janela | 90 de 90 | ENTRAR 8.151 a 8.161 ms depois do primeiro quadro; home cerca de 1.704 ms depois do clique |
| `janela-real.mjs`, **Chrome e Brave reais** | Chrome 43 de 43 a 1440 px; Brave sem reprovação a 1440 e 1536 px | Mediana e p95 de 5,6 ms por quadro, nenhum acima de 50 ms. Na primeira rodada, 8 das 16 visitas ficaram de fora por janela sem desenhar, e a do Chrome foi repetida |
| `janela-real.mjs --modo=celular` e `--modo=calmo` | 73 de 73 e 33 de 33 | |
| Som contra a imagem, Edge e Chrome | A trava difere de 0 a 12 ms, e o fim da saída, 1 ms | Medido pela hora de início de cada arquivo. Com o MP3 faltando, a abertura segue muda; com ele 6 s atrasado, a parte que já passou não toca |
| `identidade.mjs`, `ordem.mjs`, `volta-home.mjs` | 295 de 295, 106 de 106, 3 de 3 | |
| `paginas.mjs`, só a home | 770 de 770 | |
| `varredura.mjs` | Nenhum achado | |
| Clarões, por célula de 1/48 da tela | Até 3,5 por segundo em no máximo 2% da tela | Deitada, três tamanhos em pé e a saída. A primeira versão do ritmo novo chegava a 9%; baixar a luz a partir do azul resolveu |
| Trilha, medida em arquivo | -18,8 LUFS, pico real de -3,2 dBTP | A trava fica 6,8 LU acima do que vem antes, e 5,6 LU em alto-falante pequeno. Em mono, a perda é de 0,1 LU |

**Defeito achado pelos testes.** No meio segundo de preto antes de a TV ligar, um fio quebrado da carta aparecia na altura do acento. O teste da aba de fundo reprovou, e a cena agora só desenha o tubo a partir de `liga`.

**Capturas.** `reference/fase2/capturas/abertura-convergencia-*.jpg` foram refeitas: a sequência deitada, em pé, a saída e o quadro final em seis telas.

**O que não foi verificado nesta parte.** Safari, Firefox e aparelhos reais. A trilha foi conferida por medição; ninguém a tinha ouvido quando esta entrada foi escrita.

### Abertura "Convergência", 23/12/2026

Pedido do proprietário: mexer só na abertura, que ele achava monótona, e levá-la para perto do cinema, a partir do tema do site.

**O que mudou.**
- Cena nova em WebGL2, num worker com `OffscreenCanvas` (`local-abertura-cena.js`), controle na página (`local-abertura.js`), som sintetizado (`local-abertura-som.js`) e gerador das máscaras (`tools/gerar-abertura.mjs`). A carta em CSS saiu; a reserva em CSS é outra, com a mesma ideia.
- `tools/patch-bundle.mjs`: o ENTRAR e o fechamento da camada passam pela abertura.
- O ENTRAR da abertura é um bilhete cheio. De 768 a 991 px ele usa a variante do computador, com hover e foco; antes aparecia ali a do celular, sem os dois.
- Peso na primeira visita: 21 KB de script comprimido e uma máscara de 33 KB (41 KB no celular). O som, 4 KB, só depois de um gesto.

| Verificação | Resultado | Observação |
|---|---|---|
| `abertura.mjs`, Edge sem janela | 88 de 88 | ENTRAR 8.203 a 8.214 ms depois do primeiro quadro; home cerca de 1.709 ms depois do clique, dentro da referência antiga; a luz da saída acaba em 1.617 a 1.631 ms. Pular, rever, desistir, teclado, aba de fundo, placa ausente, arquivos bloqueados ou atrasados, texturas faltando |
| `janela-real.mjs`, **Chrome e Brave reais** | 49 de 49 a 1440 px e 49 de 49 a 1536 px | Limpa e com cache: nenhum quadro acima de 50 ms na abertura. A 1536 px, onde a medida para no ENTRAR, mediana de 7 ms por quadro e p95 de 7,1 ms. Tutorial, rolo e trailer sem mudança |
| `janela-real.mjs --modo=celular` | 73 de 73 | As primeiras rodadas reprovaram: ver "Saltos do perfil novo" |
| `janela-real.mjs --modo=calmo` | 33 de 33 | |
| `identidade.mjs` | 295 de 295 | Todas as partes; na abertura, cinco larguras com 21 formas separadas |
| `interacoes.mjs`, `ordem.mjs`, `volta-home.mjs` | 517 de 517, 106 de 106, 14 de 14 | |
| `paginas.mjs` | matriz e títulos da home e da Programação 1.440 de 1.440, menus da home 144 de 144, links, dados e marca 822 de 823 | A reprovação não era da abertura: o trailer de Aquilo que Você Deseja tinha saído do ar. Trocado no mesmo dia, ver a entrada abaixo |
| `varredura.mjs` | Nenhum achado | |

**Revisão.** Duas rodadas, cada uma com crítica dos quadros e revisão do código com os achados verificados por outro leitor. Na segunda, nove defeitos, todos corrigidos. Os que mais apareceriam: uma aba aberta em segundo plano mostrava um clarão colorido antes do preto (o teste novo reprova sem o conserto); em rede muito lenta, o nome já aceso sumia e a espera recomeçava; e a home só aparecia 0,35 s depois do que a referência permite.

**Saltos do perfil novo.** Nas visitas limpas do celular, a tela parava em saltos de até 1,5 s. Uma página vazia, sem o site aberto, faz o mesmo nos primeiros 10 s ou mais de um perfil recém-criado, e com duas janelas lado a lado as duas param no mesmo instante. Não vem da abertura. O teste agora espera 3 s seguidos sem salto antes da primeira visita.

**Capturas.** `reference/fase2/capturas/abertura-convergencia-*.jpg`: a sequência a 1440 px, a saída, o celular e o quadro final em seis telas.

**O que não foi verificado nesta parte.** Safari, Firefox e aparelhos reais. Onde faltar WebGL2 no worker, entra a reserva em CSS, testada no Edge com a placa desligada. O som foi medido em arquivo (pico de -2 dBFS) e disparado nos testes, mas ninguém o ouviu ainda.

### Trailer de Aquilo que Você Deseja, 23/12/2026

O trailer dublado (`E9secK4nEGI`) saiu do ar junto com o canal que o publicava, `@LookeFilmes`: os dois respondem 404. A sessão passou a usar o trailer oficial da Magnolia Pictures & Magnet Releasing (`JiljqpKZNpw`, em inglês), que já era o reserva na pesquisa de trailers.

Não achei substituto oficial em português. O canal principal da Looke, `@looke`, não devolveu nada do filme, e as cópias dubladas ou legendadas que restam são de canais de terceiros.

Conferido no Edge sem janela: oEmbed 200, o trailer toca pelo clique na página, com som e na faixa original, e o link externo leva ao mesmo vídeo. `trailers.mjs` 39 de 39 (oEmbed dos 33 trailers e os casos deste filme), `paginas.mjs` em links e dados 736 de 736, `checar-textos.mjs` e `varredura.mjs` sem achados.

### Faixa do topo das páginas de sessão, 10/12/2026

Pedido do proprietário: a imagem do alto da página de cada filme ficava "meio aleatória/mal encaixada", com o peito das pessoas e as cabeças cortadas. Ele queria outra imagem, bem enquadrada nessas dimensões, em todos os filmes.

**Causa.** A faixa usava o `hero` 16:9 inteiro, com `object-fit: cover`. A faixa vai de 2,3:1 a 5,5:1, e o `app.js` aumenta a imagem 1,2 vez e a sobe 10%. A 4,4:1, só apareciam as linhas de 0,32 a 0,77 do still, e nos heros os rostos costumam ficar no terço de cima.

**O que mudou.**
- `imagens.topo` ficou obrigatório, no esquema e no modelo. As 32 sessões ganharam um recorte deitado (2,4:1) e um em pé (4:5). Os 64 recortes saem de stills que a sessão já tinha cadastrados. A escolha de cada uma está em `reference/fase2/relatorios/topo-das-sessoes.md`, e o procedimento, na seção 4.
- `tools/imagens-sessoes.mjs` gera `topo-*.webp` e `topo-retrato-*.webp`: 190 arquivos, 16 MB. Com `--forcar`, apaga antes os `topo-` da sessão.
- `src/data/films.ts` monta o srcset com os arquivos que existem, e o build para se faltar um lado.
- `CaseHero.astro` usa `<picture>`, com a fonte em pé para `orientation: portrait` e `sizes="120vw"`.
- O `hero` continua no cartão da próxima sessão, nos prêmios e no trailer. Nenhum script reaproveita a imagem do cartão na transição; a imagem da página nova só aparece com fade.
- `tools/previa-topo.mjs` é novo: simula a faixa de cada sessão a partir dos arquivos gerados.

| Verificação | Resultado | Observação |
|---|---|---|
| `npm run build` | Passou | 40 páginas |
| `tools/checar-textos.mjs` | 32 sessões dentro dos limites | |
| Páginas reais no Edge sem janela | 32 sessões em 6 telas | 2000x825, 1440x900, 1280x720, 390x844, 768x1024 e 844x390. A imagem carregada é sempre um `topo-`: a deitada nas telas deitadas, a em pé no celular e no tablet. Opacidade 1. As folhas de captura foram vistas uma a uma; a posição medida da imagem confere com a simulação de `previa-topo.mjs` |
| `tools/testes/paginas.mjs`, matriz | 1.230 de 1.230 | As 32 páginas de sessão a 1440x900 e 390x844, e três da amostra em mais 6 tamanhos, de 320x568 a 1920x1080: imagens completas, rede, CSP, nada transbordando, nenhum texto cortado |
| `tools/testes/interacoes.mjs`, cadeia e peso | 60 de 60 | A página de sessão pesa 773 KB a 1440 px e 640 KB no celular, sem imagem baixada duas vezes |
| `tools/testes/varredura.mjs` | Nenhum achado | Depois do último build |

**Trocas depois da página real.** A simulação previu bem a posição da imagem; o que errou foi a posição dos rostos, estimada a olho nas folhas com grade. Na página real, foram refeitos:
- os recortes deitados de 7 sessões (Entrevista com o Demônio, Pulp Fiction, Casamento Sangrento + A Viúva, The Long Walk, The Menu, O Mistério de Silver Lake e Cães de Guerra);
- os em pé de 4, porque o tablet em pé corta mais em cima que o celular. Em Cães de Guerra e Silver Lake, o recorte em pé saiu de outra cena do cadastro.

**Peso.** A 1440 px, a faixa baixa `topo-1920` (107 KB em média), contra 92 KB do `hero-1600` de antes. No celular de densidade 2,6, baixa `topo-retrato-1200` (169 KB em média), contra 44 KB do `hero-1080`. Esse still de 1080x608 aparecia ampliado cerca de 3 vezes na faixa em pé.

**O que não foi verificado nesta parte.**
- Safari, Firefox e aparelhos reais.
- Celular deitado: a faixa vira uma tira de 0 a 153 px de altura, porque é a sobra da janela depois do texto (estrutura herdada). A 844x390, ela mostra as linhas de 0,40 a 0,65 do recorte, na altura dos olhos, e some em 8 das 32 sessões.
- Sisu e Eles Vivem têm originais de 1.422 e 1.458 px de largura, que aparecem ampliados cerca de 1,7 vez numa janela de 2000 px.

### Sessões de dezembro de 2026 e janeiro de 2027, 10/12/2026

Build final com as 32 sessões, servido em 4322, no Edge sem janela. As suítes rodaram uma de cada vez. Só as partes que as sessões novas alcançam rodaram: o código do site não mudou.

| Verificação | Resultado | Observação |
|---|---|---|
| `npm run build` | Passou | 40 páginas |
| `tools/checar-textos.mjs` | 32 sessões dentro dos limites | |
| `tools/testes/ordem.mjs` | 106 de 106 | Relógio controlado em America/Sao_Paulo. Cada virada de domingo, de 13/12/2026 a 31/01/2027, na home e na Programação, inclusive a troca de ano em 27/12. Rocky em destaque até 12/12 às 23:59; Advogado do Diabo a partir de 13/12; Demolição a partir de 24/01; o aviso "Sem sinal" a partir de 31/01/2027 às 00:00. A ordem completa das 32 em 31/01/2027, o término explícito na última sessão, e a home aberta e ociosa que recarrega nas viradas |
| `tools/testes/paginas.mjs`, matriz | 210 de 210 | As sete sessões novas a 1440 e a 390 px |
| `tools/testes/paginas.mjs`, dados, marca e links | 822 de 823, e links repetidos: 53 de 53 | A falha foi o perfil do X: o oEmbed público do X respondeu 503 duas vezes seguidas, e 200 para a mesma consulta feita à mão logo depois. Na terceira rodada dos links, 53 de 53 |
| `tools/testes/paginas.mjs`, títulos | 1.290 de 1.290 | Home e Programação nos instantes do teste, com sessão futura, título longo e aviso |
| `tools/testes/paginas.mjs`, menus | 432 de 432 | Com os sete filmes novos nas listas |
| `tools/testes/trailers.mjs`, oEmbed, tocar e saída | 61 de 61 | Os sete trailers novos tocam pelo clique, com som. Em A Origem o player escolheu a faixa original em inglês, não a dublagem automática; os outros seis informam só a faixa padrão, sem idioma. Antes, Laranja Mecânica e Doutor Sono, que também têm dublagem automática listada, tocaram a faixa original |
| `tools/testes/varredura.mjs` | Nenhum achado | Todo o `dist/` |
| Título do herói | Conferido | A 1440 e a 390 px, nas sete sessões novas e nas 25 anteriores, as linhas medidas do título são o dobro de `linhasTitulo` em todas, porque o texto é duplicado para a animação: nenhuma linha quebra a mais |
| Home em cada data | Vista uma a uma | Captura a 390 e a 1440 px no sábado de cada sessão nova, com o relógio falso: a sessão certa em destaque, com o rótulo "Sessão de hoje" legível sobre a imagem; em 31/01/2027, o aviso |

**Mudanças nos testes.** `ordem.mjs` ganhou as sete sessões (`DEZ`) e as viradas de 13/12/2026 a 31/01/2027; os casos que dependem da última sessão do catálogo usam `ULTIMA`, o último item de `DEZ`, em vez do slug escrito em cada caso. `trailers.mjs` passou a registrar, sem aprovar nem reprovar, a faixa de áudio que o player escolheu.

**Tutorial.** Não foi regravado. Ele mostra a home com uma sessão em destaque, e é isso que a home continua mostrando: sem as sessões novas, a home voltaria ao aviso em 13/12.

**O que não foi verificado nesta parte.** A interação completa (`interacoes.mjs`), a identidade, a abertura e a janela real não rodaram, porque nada no código mudou. Safari, Firefox, aparelhos reais e a publicação na Vercel. Os trailers tocaram a partir deste PC, no Brasil. O momento de cada imagem no filme foi deduzido, sem conferência em vídeo.

### Imagem padrão de compartilhamento, descrição e LICENSE, 16/11/2026

Build final, servido em 4322.

- **Imagem padrão.** O lema saiu da arte, que agora só tem o nome e o símbolo. Antes de escolher, três composições foram comparadas, em tamanho real e num cartão de link com a descrição acima da imagem: o logo do menu ampliado; o símbolo em cima com o nome numa linha entre fios; e o símbolo à esquerda com o nome em três linhas entre fios, que é a escolhida. Nela o nome fica maior no cartão de 400 px e retoma o motivo do rodapé. A imagem tem URL nova, `/og/padrao-v2.jpg`, nas metas `og:image` e `twitter:image` de todas as páginas sem imagem própria, com texto alternativo novo. `/og/padrao.jpg` continua no ar com a mesma imagem. As 25 imagens das sessões não foram regeradas: os hashes são os mesmos de antes.
- **Descrição.** `SITE.description` passou a "Curadoria de cinema e sessões ao vivo no Discord.", que aparece na meta description, em `og:description` e em `twitter:description` da home, e na descrição do canal RSS. As outras páginas e as sessões mantêm as descrições próprias. O lema segue no site.
- **LICENSE.** Aviso proprietário em português na raiz, com todos os direitos reservados a Olwtelet sobre as partes originais, sem licença para copiar, modificar, redistribuir, republicar ou usar sem autorização prévia por escrito, e pedidos por filmeshdonlinegratisbr@gmail.com. Os materiais de terceiros ficam de fora, um por um, a partir do inventário do repositório: a estrutura da Siena (inclusive os trechos citados em `tools/patch-bundle.mjs` e o texto da Siena copiado em `docs/historico/`), as bibliotecas do `app.js`, o jQuery, o Webflow (inclusive o script inline do `BaseLayout.astro`), as fontes OFL, os ícones, as imagens do TMDB, os trailers, os dados factuais dos filmes e as dependências npm. Os avisos existentes continuam valendo, e nenhuma licença é declarada onde o repositório não identifica uma. O README ganhou um resumo com link, e a linha que apresenta o `app.js` passou a dizer que ele é material de terceiros.

| Verificação | Resultado | Observação |
|---|---|---|
| `npm run build` | Passou | |
| `tools/testes/paginas.mjs`, partes dados e marca | 609 de 609 | Home com a frase nas três descrições e a imagem nova nas duas metas; Programação, Sobre, Contato, Termos e 404 com a imagem nova e descrição própria; cada sessão com a própria descrição e a própria imagem; o lema ainda no site; `padrao.jpg` igual a `padrao-v2.jpg`; o gerador sem o lema; o símbolo branco no lugar novo; nenhum pixel claro fora do bloco do símbolo e do nome, para que lema, data ou texto pequeno não voltem |
| Imagem em tamanho real e reduzida | Conferida | 1200 x 630; cartão de 400 px com a descrição acima; recorte 2:1 do X; prévia de 300 px |
| `tools/testes/varredura.mjs` | Nenhum achado | Todo o `dist/` |

### Retrato do Olwtelet, símbolo preto e branco e sons, 10/11/2026

Build final, servido em 4322. Três mudanças; estrutura, textos, abertura, animações e funcionalidades ficaram como estavam.

**1. Retrato em QUEM FAZ.** A foto do Olwtelet deu lugar a `reference/brand/goat.png` (1254 x 1254, pixel art). O painel de imagem muda de forma com a largura: de cerca de 0,38 de largura por altura (992 px) a 1,25 (1920 px), e 2:3 só de 480 a 991 px. Antes de escolher, três tratamentos foram comparados na página real, a 1920, 1440, 1180, 992, 820, 390 e 320 px:
- recorte da imagem quadrada cobrindo o painel: de 992 a 1180 px cortava o pompom ou a aba do gorro, por geometria;
- a imagem inteira contida, sobre um degradê do céu: emenda visível e retrato pequeno nos painéis estreitos;
- composição com fundo, a escolhida: um pôster de 1254 x 2200 com o céu da própria imagem estendido 946 px para cima. São retalhos do céu (só das regiões sem gorro e sem as estrelas grandes em cruz), virados ao acaso, com o tom médio trocado pelo das primeiras linhas e um leve escurecimento para o alto. O retrato não é alterado nem ampliado.

O tema cobre o painel com o pôster em `object-position: 63% 100%`, e o painel dos dois cartões nunca fica mais largo que alto: a partir de 992 px é no mínimo quadrado (por um `::before` com `padding-top: 100%`; um `aspect-ratio` fazia os cartões passarem da tela de 992 a 1279 px), de 480 a 991 px é no mínimo 2:3, e abaixo disso é quadrado. Assim o painel quadrado mostra a imagem original inteira, e os mais altos ganham céu acima do gorro. A 1920 px o cartão passa de 367 para 459 px de altura; no celular, o painel passa de 288 px de altura para quadrado. O nome OLWTELET, com 4,57 em, passava da borda do cartão de 480 a 573 e de 992 a 1365 px, problema que já existia; ali ele encolhe com a largura. O cartão da Sala 24 é `simbolo.png` recortado com 4% de margem (700 x 860 e 350 x 430). Textos alternativos novos; os textos dos cartões não mudaram. A foto antiga saiu de `reference/brand/` e fica no histórico do git.

**2. Volta ao símbolo preto e branco.** `tools/marca.mjs`, `tools/gerar-og.mjs`, `LogoSquare.astro`, `docs/TEMA.md` e a linha da abertura em `tools/testes/identidade.mjs` voltaram a `d6221a6`, assim como o bloco 7d do tema e o recuo do logo com o trailer aberto, só pela cor. Nada mais do commit da marca colorida foi revertido. `reference/brand/simbolo.png` é o mesmo blob de `d6221a6` (igual pixel a pixel ao anexado). Os sete derivados (máscaras, `simbolo-transparente.png`, favicons e ícones de toque) saem iguais byte a byte aos de `d6221a6`, e as 26 imagens de compartilhamento regeradas, com diferença média abaixo de 0,5. Os três links de ícone levam `?v=4`. `logo.jpg`, `logo-recorte.json` e `simbolo-cor-*` saíram. O tutorial foi regravado depois da última mudança visual: 714 quadros, a navegação com o símbolo preto e branco e o menu com COM SOM.

**3. Sons.** Os quatro arquivos antigos eram ruído largo: um estalo mecânico e um rasgo de papel até 12 kHz, com 51 a 77 ms de silêncio antes do ataque. Só dois tocavam: o realce, sem limite a cada entrada do ponteiro, e o do menu, em cliques alternados que perdiam o compasso. Os novos são sintetizados por `tools/gerar-sons.mjs`, com as matrizes WAV em `reference/sons/`:

| Arquivo | Quando toca | Som | Duração | Saída real (pico / RMS) |
|---|---|---|---|---|
| `cta_in.mp3` | O ponteiro entra num botão de ação (EXPLORAR, ENTRAR, FECHAR) | Estalo de seletor e bipe de 1 kHz, o tom de referência da carta de teste | 120 ms | −28,5 / −35 dBFS |
| `cta_out.mp3` | Clique nesses botões | Sintonia curta que trava numa quinta (1 kHz e 1,5 kHz) | 300 ms | −26 / −33 dBFS |
| `menu_IN.mp3` | O menu abre (principal, sessões, leitura, painel de filme) | Baque grave macio, subida de 440 a 880 Hz que pousa num acorde, chiado baixo pulsando a 24 Hz, como um obturador | 420 ms | −25 / −31,5 dBFS |
| `menu_OUT.mp3` | O menu fecha por ação do visitante | A nota desce de 880 a 330 Hz com o filtro fechando, e um baque | 340 ms | −27,5 / −34 dBFS |

Nada abaixo de 70 Hz nem acima de 9 kHz; ataque entre 8 e 11 ms depois de decodificado; 37 KB os quatro, contra 95 KB. Os antigos ficam em `reference/retirados-fase2/assets/audio/`, fora do git.

Quem toca é `public/assets/js/local-som.js`. A classe de som do `app.js` ficou sem gatilhos por duas trocas em `tools/patch-bundle.mjs`. As regras:
- só em computador com mouse; no celular e no tablet de toque nada é baixado nem tocado, e o botão de silenciar não aparece;
- nada é baixado antes de um gesto que libera o áudio (clique ou tecla comum);
- o realce só toca com o ponteiro em movimento, uma vez por botão e no máximo a cada 140 ms;
- abrir e fechar seguem o estado real dos painéis (evento `fhd:menu` de `local-menu.js`), inclusive pelo teclado e nos painéis que o bundle abre por classe; o menu que fecha porque a página está mudando não toca;
- um som que não carregou não toca depois, e com o áudio suspenso nada se acumula;
- arquivo quebrado ou áudio indisponível não trava nada;
- o botão COM SOM / SEM SOM, na linha do copyright do menu principal, silencia tudo. A escolha vale até recarregar a página, porque os textos legais dizem que o site não usa armazenamento local.

| Verificação | Resultado | Observação |
|---|---|---|
| `npm run build` | Passou | Depois do tutorial |
| `tools/testes/paginas.mjs`, parte marca | 70 de 70 | Favicons, ícones e máscaras contra `simbolo.png`, tema com a máscara em `currentColor` e `difference`, nenhuma marca colorida no build, nas fontes nem nos geradores, símbolo branco e sem cor nas 26 imagens de compartilhamento, cartão da Sala 24 recortado de `simbolo.png`, pôster do Olwtelet igual à `goat.png` sem esticar |
| `tools/testes/paginas.mjs`, marca, dados, links, matriz e menus | 1.704 de 1.705 | Home, Programação, Sobre, Contato, 404, Rocky e a sessão dupla, em todos os tamanhos da suíte, duas páginas por vez. A falha foi um acento do título que rola na home a 390 px, pego no meio do giro; repetido sozinho três vezes, 15 de 15 em cada |
| `tools/testes/interacoes.mjs`, todas as seções | 510 de 511 | A falha foi a roda na lista do painel pequeno, que não rolou uma vez; a seção filtro repetida deu 96 de 96 |
| `tools/testes/interacoes.mjs`, teclado, mouse, toque, cadeia e peso, no build final | 381 de 381 | |
| `tools/testes/interacoes.mjs`, som | 29 de 29 | Nada antes do gesto; hover uma vez e nada com o ponteiro parado; abrir e fechar pelo mouse e pelo teclado, na home e numa sessão; a leitura da sessão; silenciar e religar, inclusive pelo Espaço, com a escolha atravessando o Taxi; o copyright numa linha ao lado do botão; volta à home sem nada em dobro; clique no botão de ação; arquivo quebrado; celular sem download, sem som e sem botão |
| `tools/testes/paginas.mjs`, matriz e menus do Sobre, no build final | 168 de 168 | Depois das últimas regras do nome no cartão e das consultas por intervalo, em todos os tamanhos da suíte |
| `tools/testes/identidade.mjs`, abertura, cursor e canais | 113 de 113 | A abertura não pede a máscara grande do símbolo |
| `tools/testes/varredura.mjs` | Nenhum achado | Todo o `dist/` |
| Escuta técnica | 9 sons na saída para 9 toques | A saída real do Howler gravada durante uma sequência de gestos: cada som aparece uma vez, no tempo do gesto, sempre no mesmo nível, e o trecho silenciado fica em silêncio digital |
| Fundo atrás do símbolo do menu | Contraste mínimo de 2,6:1 | Nas 29 páginas a 1440 e a 390 px. O pior é Django a 1440 px, sobre uma foto marrom; o símbolo segue legível, como na versão de `d6221a6` |

**Revisão.** Dois agentes mapearam a marca e o som antes da mudança. Depois, uma revisão adversarial confirmou 19 pontos, todos corrigidos, e uma conferência independente verificou as correções. Os principais:
- o queixo cortado no painel quadrado com `63% 85%`;
- o fechar do menu mudo pelo teclado;
- a leitura das sessões sem som;
- o carregamento por tecla sem ativação, que acumulava toques;
- o Espaço no botão engolido pelo carrossel;
- o rótulo SONS LIGADOS, que quebrava o copyright em duas linhas;
- o `simbolo.png` com outro EXIF;
- o nome OLWTELET cortado de 480 a 573 px.

**O que não foi verificado nesta parte.**
- Escuta pelo ouvido: ela é do proprietário. O arquivo de escuta, com os novos e os antigos em sequência, foi entregue junto do relatório.
- Safari, Firefox e aparelhos reais.
- O iPad com trackpad conta como computador com mouse e toca os sons.
- O codificador de MP3 de `tools/gerar-sons.mjs` é o do Windows.
- Discord, WhatsApp, Facebook e X podem mostrar a imagem de compartilhamento colorida até renovar o cache, porque a URL não mudou. Em 16/11/2026 a imagem padrão ganhou URL nova.

### Marca colorida a partir de `logo.jpg`, 09/11/2026

Revertida em 10/11/2026: a marca voltou ao símbolo preto e branco (subseção acima). Fica aqui como registro.

Build final, servido em 4322. Mudou só a identidade visual. Estrutura, textos, abertura, animações e funcionalidades ficaram como estavam.

**Onde a marca foi trocada.** Toda imagem do símbolo agora sai de `reference/brand/logo.jpg`. `npm run marca` (`tools/marca.mjs`) grava o símbolo colorido, os favicons, os ícones de toque e `logo-recorte.json`. `tools/imagens-quem-faz.mjs` grava o cartão da Sala 24, com esse recorte. `npm run og` e `npm run tutorial` usam o símbolo colorido já gerado. Nenhum lugar novo ganhou logo, e os ícones das redes sociais não mudaram.

| Contexto | Antes | Agora |
|---|---|---|
| Menu (`.marca-nav`), em toda página menos a 404, que não tem menu nem rodapé e mostra a marca só no favicon | Máscara branca em `difference` | `simbolo-cor-256.webp`: A colorido, fundo transparente e halo escuro, fora da mescla. Só o nome continua em `difference` |
| Rodapé e topo do Sobre (`LogoSquare`) | Máscara branca | O mesmo arquivo colorido, pela mesma classe `.marca-simbolo` |
| Cartão "Comunidade" em QUEM FAZ | `Logo da Sala 24.jpg` | `logo.jpg`, recortada por `tools/imagens-quem-faz.mjs` com 4% de margem: 860x1058 e 430x529 |
| Favicon (`favicon.svg` e `favicon-32.png`) | A branco com contorno | A colorido, fundo transparente e halo escuro, que fica legível em aba clara e escura; versão `?v=3` |
| Ícones de toque (`icone-toque-180.png`, `icone-512.png`) | A branco | O JPG recortado em quadrado, com o campo preto da própria logo e o símbolo em 80% da altura |
| 26 imagens de compartilhamento (`public/og/`) | A branco | `simbolo-cor-768.webp`, regeradas por `npm run og` |
| Vídeo do tutorial e o pôster dele | Menu com a marca antiga | Regravado por `npm run tutorial`: 714 quadros, a navegação já com o A colorido |

**Fundo transparente.** O fundo externo sai pelo preenchimento a partir das bordas da imagem: pixel com valor até 6, com uma erosão de raio 3 para que o preenchimento não entre pelas linhas pretas finas. Os pretos internos do desenho continuam opacos. A forma é recortada a 784x982 px do original, sem redesenho e sem mudança de cor. O halo, de cor `#050506`, cobre 24 px do arquivo de 836x1034 px. `reference/brand/logo-recorte.json` guarda o recorte e é lido pelos testes e pelo gerador do cartão.

**Enquadramento.** No CSS, um `::before` pinta o arquivo inteiro com 105,3% da altura da caixa. Assim a forma tem a altura da caixa, e o halo passa um pouco dela sem ser cortado. A caixa do menu mantém `aspect-ratio: .8`, e a do rodapé `89 / 88`. Os tamanhos e a posição do nome não mudaram.

**Contraste.** O nome continua em `difference` sobre qualquer fundo. O símbolo fica fora da mescla, porque a inversão trocaria as cores. Sobre fundo claro, o contorno do halo é que separa o desenho. Com o trailer aberto, o símbolo recua junto com o nome, para opacidade 0,22.

**Arquivos retirados.** Saíram do repositório `simbolo-mascara-256.webp`, `simbolo-mascara.webp`, `simbolo-transparente.png`, `reference/brand/simbolo.png` e `reference/brand/Logo da Sala 24.jpg`. Os geradores leem só `logo.jpg`, então um build ou um `npm run marca` futuro não traz a marca antiga de volta. A parte "marca" do teste de páginas reprova se os arquivos antigos voltarem ao build ou forem citados no CSS.

| Verificação | Resultado | Observação |
|---|---|---|
| `npm run build` | Passou | Depois do CSS, das imagens de compartilhamento e do tutorial |
| `tools/testes/paginas.mjs`, parte marca | 65 de 65 | Reescrita contra `logo.jpg`. Confere: favicon colorido e transparente, legível sobre claro e escuro, com os pretos internos opacos a 32 e 96 px; ícones iguais ao recorte do JPG; cores do símbolo; pretos internos, casa preta da escala de cinza opaca e fundo externo transparente, em pontos medidos na fonte; halo escuro em todo o contorno e sem encostar na borda do arquivo; nenhuma mescla além de `normal` no símbolo nem na caixa do menu; o `::before` inteiro; pixels coloridos no símbolo das 26 imagens de compartilhamento; nenhum arquivo nem referência da máscara antiga |
| `tools/testes/paginas.mjs`, marca, dados, links, matriz e menus | 1.507 de 1.508 | Home, Sobre, Contato, 404, Rocky e a sessão dupla, em todos os tamanhos da suíte, duas páginas por vez. A falha foi o menu aberto do Contato a 1920 px, com os links ainda subindo na animação (2 a 15 px de corte na base). Repetido sozinho três vezes a 1920 px, com home, Sobre e Contato: 35 de 35 em cada vez. Esta rodada usou a parte marca de antes da segunda revisão, com 41 checagens; a de agora rodou à parte, na linha acima |
| `tools/testes/identidade.mjs`, abertura, cursor e canais | 113 de 113 | A abertura não pede o símbolo grande das imagens de compartilhamento |
| `tools/testes/varredura.mjs` | Nenhum achado | Todo o `dist/` |
| Símbolo do menu sobre fundo branco, ampliado 4 vezes | Contorno inteiro | 1440 e 390 px: o halo aparece no topo, na base e nas pontas, sem corte |
| Capturas antes e depois | Menu a 1440 e 390 px, menu aberto, rodapé, Sobre a 390 px, favicon em aba clara e escura, cartão da Sala 24, imagens de compartilhamento | O build do commit anterior serviu para as capturas de antes |

**Correções depois da revisão adversarial.** A revisão, feita por agentes com verificação independente, levantou estes pontos, que foram corrigidos antes do commit.
- O `background-size: auto 105.3%` cortava o halo no topo, na base e nas pontas. Agora o arquivo inteiro vai num `::before` mais alto que a caixa, no site e no modelo das imagens de compartilhamento, que foram regeradas.
- Com o trailer aberto, só o nome recuava. Agora o símbolo recua também.
- O teste conferia o halo no arquivo, não no que o CSS pinta. Agora confere também a regra do `::before`.
- Dois pontos de "preto interno" do teste não eram pretos na fonte: um era branco, outro passava do limiar. Agora o teste usa três pretos internos e três pontos externos, todos medidos em `logo.jpg`.
- As imagens de compartilhamento só tinham tamanho e formato conferidos. Agora o teste exige pixels coloridos na área do símbolo, o que reprova o A branco antigo.
- A checagem da mescla procurava um texto literal. Agora lê todas as regras do CSS, inclusive dentro de `@media`, e reprova qualquer valor diferente de `normal`.

Uma segunda revisão, depois dessas correções, achou mais quatro buracos nos testes e um na documentação, todos corrigidos. Nenhum era defeito do site.
- Nenhum ponto cobria a casa preta da escala de cinza, que vale 11 e 12 e encosta no fundo externo. Se o limiar do fundo subisse para 14, ela ganharia um entalhe transparente, e o teste passaria. Agora dois pontos dela têm de ficar opacos. O ponto (620, 700) saiu, porque fica a 9 px da linha branca, e o halo o repintaria; os três pontos internos de agora ficam a 31, 40 e 47 px de qualquer pixel do desenho.
- Os favicons não conferiam os pretos internos. Uma chave de luminância que vazasse o miolo do A passava. Agora os três pontos internos têm de ficar opacos a 32 e a 96 px.
- A cor das imagens de compartilhamento era conferida em 3 das 26. Agora são todas; a versão anterior de Bugonia, com o A branco, dá 0 pixels coloridos na área do símbolo e reprova.
- Um halo cortado pela borda do arquivo não aparecia no laço do contorno, que pula a moldura. Agora nenhum pixel da moldura do símbolo, de 256 e de 768, nem dos favicons, pode ter alfa 200 ou mais. Hoje o máximo é 137. Cortar 1 px de cada lado do símbolo de 256 já reprova.
- Esta seção dizia "em toda página" para o menu, mas a 404 não tem menu.

Com o símbolo no `::before`, a checagem "sem texto vazio ocupando espaço" da matriz passou a acusar a caixa da marca como vazia, em 34 casos. Ela agora aceita também imagem pintada num `::before` ou `::after` com `content`, que é conteúdo visível como uma imagem de fundo na própria caixa.

**Topo do Sobre no computador.** A partir de 480 px, o símbolo do topo do Sobre fica atrás da moldura do painel, como já ficava antes da troca: a regra original só o põe na frente abaixo de 480 px (`z-index: 2`). O pedido era não pôr logo onde hoje não aparece, então isso não mudou. No celular ele aparece, colorido.

**O que não foi verificado nesta parte.** Safari, Firefox e aparelhos reais. Discord, WhatsApp, Facebook e X guardam a imagem de compartilhamento pela URL, que não mudou, e podem mostrar o cartão antigo até renovar o cache. O `logo.jpg` recebido é um PNG com extensão .jpg; o `sharp` lê pelo conteúdo, e isso não muda nada no resultado. O halo é feito com um núcleo quadrado, e nas diagonais fica até cerca de 40% mais largo que nos lados; na tela isso não aparece.

### Contato, canais e imagens de "QUEM FAZ", 08/11/2026

Build final, servido em 4322. O build do commit anterior (`2d4beb2`), servido em 4323, foi usado só para as capturas de antes.

**O que mudou.**
- **Canais.** O YouTube passou a `https://www.youtube.com/@Outelet` e o X a `https://x.com/Olwtelet`, em `src/data/site.ts`. Rodapé, menu, Sobre e JSON-LD leem desse arquivo. O e-mail público já era `filmeshdonlinegratisbr@gmail.com` e ficou igual. Os links de trailer (`youtube.com/watch` e `/embed`) não passam por esses dados e não mudaram.
- **Imagens dos cartões.** O cartão "Curadoria" mostra a foto do Olwtelet e o "Comunidade" mostra a logo da Sala 24, no lugar do cartão de teste.
- **Geometria do painel de imagem.** No cartão de teste, a altura variava com o arquivo que o navegador escolhia, porque o de 640 era 16:9 e o de 800, 2:3. Agora a imagem preenche o painel sem ditar a altura do cartão. A 992 px ou mais, o painel acompanha o texto. De 480 a 991 px, fica em 2:3, como o arquivo de 800. Abaixo de 480 px, mantém os 18rem do original, com a imagem inteira dentro dele, e não mais os 140% de altura.
- **Foto.** Recorte de x 205 a 625 no original de 736 x 981, alinhado pelo topo. Sai da borda direita o tronco, a perna e o canto inferior da pessoa que segura o guarda-chuva. A mão dela no cabo continua, porque cortar ali cortaria o braço de quem está na foto. A marca "SK23" no canto inferior direito também fica fora do recorte; o original, com a marca, está guardado.
- **Logo.** Recortada no símbolo com 4% de margem e posta com `object-fit: contain` sobre o preto puro da própria imagem. O padding do painel dá o respiro.
- **Acabamento.** Uma faixa SMPTE de 3 px fecha a base do painel nos dois cartões. Os dois têm texto alternativo. Os arquivos somam 61 KB nas versões maiores.

| Verificação | Resultado | Observação |
|---|---|---|
| `npm run build` | Passou | No build há 66 `mailto:filmeshdonlinegratisbr@gmail.com`, 64 `youtube.com/@Outelet` e 64 `x.com/Olwtelet`, e nenhum endereço antigo |
| `tools/testes/varredura.mjs` | Nenhum achado | A lista de links externos permitidos agora aceita só esses dois perfis |
| `tools/testes/paginas.mjs`, links, dados e marca | 583 de 583 | O YouTube respondeu 200 com "Olwtelet - YouTube", e o X respondeu 200 com "Olwtelet (@Olwtelet) / X" |
| `tools/testes/paginas.mjs`, matriz e menus de Sobre e Contato | 336 de 336 | 8 tamanhos, de 320 a 1920 px: a janela não anda de lado, nenhum texto cortado, imagens completas |
| `tools/testes/identidade.mjs`, canais | 40 de 40 | Em home, sessão, Sobre, Contato e Termos, o X e o YouTube levam aos perfis novos e todo `mailto:` ao endereço público. O clique no X do rodapé e do menu abre `x.com/Olwtelet` em cinco larguras. O JSON-LD traz os dois |
| Painéis medidos a 1920, 1440, 1280, 820, 390, 360 e 320 px | Mesmas caixas de antes | 459x367, 339x454, 299x475, 376x565 (antes 563), 355x288, 325x288 e 285x288. Nenhum texto sai do cartão |
| Capturas antes e depois de cada cartão | 1440, 390 e 320 px | A cabeça e o rosto ficam à vista em todas as larguras; a logo fica grande e centrada |

**O que não foi verificado nesta parte.** Safari, Firefox e aparelhos reais. A foto original tem só 736 px de largura, e o recorte tem 420 px. Em telas de alta densidade, a imagem aparece ampliada até cerca de 2 vezes e fica um pouco macia.

### Classificação etária dos 26 filmes, 08/11/2026

Build final, servido em 4322. Mudaram o dado de quatro filmes, o rótulo da ficha ("Classificação etária") e a obrigatoriedade do campo.

| Verificação | Resultado | Observação |
|---|---|---|
| `npm run build` | Passou | O zod recusa filme sem classificação |
| `tools/testes/paginas.mjs`, parte dados | 503 de 503 | Duas checagens novas em cada uma das 25 sessões: todo filme tem idade no dado, e a ficha mostra "Classificação etária" com o valor de cada filme. A sessão dupla tem 18 e 18 |
| `tools/testes/paginas.mjs`, matriz | 165 de 165 | Laranja Mecânica, Eles Vivem, Rocky, Aquilo que Você Deseja e a sessão dupla a 1440, 390 e 320 px: nada cortado nem transbordando |
| `tools/testes/varredura.mjs` | Nenhum achado | Inclui a regra de nenhuma estrela, nota ou avaliação |
| Ficha vista no navegador | 1440, 390 e 320 px | O rótulo "Classificação etária" cabe numa linha e o valor fica inteiro dentro da janela da ficha, com o letreiro andando |

**O que não foi verificado nesta parte.** O DOU não abriu nesta rodada: o navegador do app recusa o in.gov.br, e o Chrome estava desconectado. As seis portarias foram mantidas como estavam registradas, sem reabrir. A consulta do ClassInd, que pede login, não fez parte do critério.

### Sessões de novembro e dezembro de 2026, 06 e 07/11/2026

Build final com as 25 sessões, servido em 4322, no Edge sem janela, salvo indicação. Onde a tabela diz "dois builds", o build do commit anterior (`09d6d49`, 21 sessões, tutorial anterior) foi servido em 4323, e os dois rodaram alternados. O PC teve processos de jogo abertos a bateria toda: cerca de 200 nas etapas 3 e 4 e nas duas cadeias do começo da 5, e 5 daí em diante. Nas duas primeiras etapas o registro só diz se havia jogo, e a suíte de interações começou sem nenhum. O log dos trailers para às 18:55 de 06/11, na parte do teclado; o Windows registra o boot às 00:02 de 07/11, e a bateria foi retomada às 00:36 pelas partes que faltavam. As suítes rodaram uma de cada vez. Parte delas rodou presa a 4 núcleos e em prioridade baixa, para não disputar a máquina; isso pesou nas leituras, como mostra o parágrafo delas, abaixo.

| Verificação | Resultado | Observação |
|---|---|---|
| `tools/testes/varredura.mjs` | Nenhum achado | |
| `tools/checar-textos.mjs` | 25 sessões dentro dos limites | |
| `tools/testes/ordem.mjs` | 80 de 80 | Relógio controlado em America/Sao_Paulo. Laranja Mecânica em destaque de 01/11 a 14/11 às 23:59, inclusive no sábado 07/11, sem sessão. Eles Vivem a partir de 15/11. Entrevista com o Demônio a partir de 22/11, inclusive no sábado 28/11, sem sessão. Rocky a partir de 06/12. O aviso "Sem sinal" a partir de 13/12 às 00:00 e ainda em 01/03/2027. Também a ordem completa das 25 em 13/12, o término explícito na última sessão e numa do meio, a home aberta e ociosa que recarrega em cada virada e destaca a seguinte, e a abertura na tela, que não recarrega |
| `tools/testes/trailers.mjs` | Antes do reinício, 504 aprovações e 2 falhas, repetidas: 15 de 15. Depois, 59 aprovações e 98 de 98 | As 2 falhas eram em fechar: o YouTube não começou a tocar em 60 s. Depois do reinício, teclado, controles e celular deitado rodaram, e a suíte caiu no começo da geometria. Geometria, saída e, nas 25 sessões, o link externo abrindo o mesmo trailer do player rodaram na etapa 3 e deram 98 de 98 |
| `tools/testes/paginas.mjs` | 4.233 de 4.234, mais o despejo sem falha | Marca, dados e links: 536. Matriz: 1.980, com as páginas fixas nos 8 tamanhos, as 25 sessões a 1440 e a 390 px e 3 sessões nos outros 6. Títulos: 1.290, com os instantes de 06/11 e do aviso. Menus: 427 de 428, com o aviso no lugar da próxima sessão. A falha foi o toque no menu da Programação a 320 px, sem resposta em 10 s; repetido a 320 e 360 px, deu 10 de 10, duas vezes em cada build. O despejo de textos rodou com sessão futura e com o aviso. Três vezes o Edge não abriu a tempo e derrubou a suíte, duas delas depois de a Programação não responder em 300 s; o que faltava rodou em blocos, e ali a Programação abriu em todos os tamanhos. A única reprovação dos blocos foi o toque no menu dela a 320 px, descrito acima |
| `tools/testes/interacoes.mjs` | 498 de 499. A cadeia repetida com a leitura antiga deu 41 de 42; com a leitura nova, 42 de 42 quatro vezes, e o mouse, 74 de 74 | As duas falhas eram do teste, com o carrossel lido nos itens 24 e 10; ver abaixo |
| `tools/testes/identidade.mjs` | 253 de 254 | A falha foi nas leituras, ver abaixo |
| `tools/testes/abertura.mjs` | Dois builds: anterior 46 de 48, novo 48 de 48 | Antes, com o build novo: 46 de 48 e 43 de 48. As falhas foram tempos fora da faixa. Na primeira rodada, a mediana do ENTER ficou cerca de 70 ms acima dos 5.800 ms, a mesma diferença da máquina da tabela do ENTER abaixo; nas outras, houve visitas lentas, com um ENTER a 16 s da navegação. Houve ainda uma visita com 303 ms de preto, abaixo dos 400 pedidos, e uma com o nome parado 18 ms menos que o 1 s pedido antes do ENTER. O código da abertura não mudou |
| `tools/testes/janela-real.mjs`, **Chrome e Brave reais** | Dois builds, duas vezes: anterior 124 de 125 e 125 de 125, novo 123 de 125 e 125 de 125 | Antes, com o build novo: 121 de 125 com o tutorial anterior e 115 de 120 com o novo. As falhas foram o tutorial parando em buffering, quase sempre por falta de quadros decodificados (7 de 8; a outra, por falta de dados), nos dois vídeos e nos dois builds: 5 com o vídeo anterior e 3 com o novo; o nome parado menos de 1 s antes do ENTER, duas vezes, por 104 e 125 ms; um trailer que não carregou no Chrome; e um primeiro quadro já com luz no Brave |
| Páginas das quatro sessões | Vistas uma a uma | Capturas a 1440 e a 390 px: nome, data, hora e estado certos, e o ano e a duração no ingresso: 1971 e 136 min, 1988 e 94, 2023 e 93, 1976 e 119 |

**O ENTER não mudou.** Mediana de 8 visitas, no Edge sem janela, em ms desde o início da abertura, alternando os dois builds três vezes. A referência de 05/11, nesta máquina, era 5.807. A diferença, de 30 a 67 ms, aparece nos dois builds e, por isso, é atribuída à máquina.

| Build | ENTER, visita limpa | ENTER, com cache | Home depois do clique, limpa e com cache |
|---|---:|---:|---:|
| Anterior, 1ª | 5.874 | 5.873 | 1.697 e 1.695 |
| Novo, 1ª | 5.837 | 5.861 | 1.696 e 1.698 |
| Anterior, 2ª | 5.858 | 5.864 | 1.697 e 1.698 |
| Novo, 2ª | 5.864 | 5.861 | 1.697 e 1.701 |
| Anterior, 3ª | 5.862 | 5.866 | 1.693 e 1.689 |
| Novo, 3ª | 5.858 | 5.860 | 1.696 e 1.698 |

**Tutorial.** Regravado em 06/11, depois que a home passou a abrir em Laranja Mecânica. O build servido nas duas primeiras etapas era de antes da gravação, e isso só apareceu em 07/11 às 02:34. Refeito o build, só os três arquivos do tutorial mudaram. A janela real da segunda etapa rodou com o vídeo anterior. As seguintes rodaram com o novo no build novo, e o build anterior, em 4323, seguiu com o vídeo anterior.

**Carrossel da Programação: a falha era do teste.** Na primeira visita à Programação a partir da home, o teste leu o carrossel nos itens 24 e 10, e não no 0. Uma sonda acompanhou essa visita oito vezes, quatro em cada build. Nas oito, a página ficou visível no item 0 e terminou parada no item 0. Em quatro, três no build anterior e uma no novo, a sonda viu o giro depois de a página ficar visível, de 7 a 8 s depois do clique; nas outras, o item 0 ficou parado até ela encerrar. Pelo código do original, o giro de entrada só começa quando o WebGL da página termina de carregar, e percorre cerca de 100 itens até voltar ao 0. Com o PC carregado, ele começava depois da leitura do teste, que pegava o meio do caminho. O teste agora espera o canvas mostrar imagem e lê o carrossel só depois de 12 s sem movimento. A mesma leitura vale para a ida da home sem sessão à Programação pelo EXPLORAR.

**Leituras.** Presas a 4 núcleos e em prioridade baixa, as leituras reprovaram nos dois builds, em checagens diferentes a cada rodada. As mais frequentes foram o cartão que salta no ciclo, a espera depois de soltar e a espera depois da seta. O anterior reprovou 1 de 4 rodadas, e o novo, 5 de 6. Para separar a página do teste, uma sonda mediu dentro da página, quadro a quadro, por 25 s, três vezes em cada build. Os dois andaram lisos, com no máximo 1,9 px por quadro e nenhuma tarefa longa. Com prioridade normal e todos os núcleos, deu 52 de 52 duas vezes em cada build, com os mesmos 5 processos de jogo das últimas quatro rodadas presas, que reprovaram nos dois builds. A diferença entre os builds na condição presa não foi explicada; a página de sessão nova tem 12% mais HTML, dos quatro filmes nas listas do menu.

**Mudanças nos testes.** `ordem.mjs` ganhou as viradas das quatro sessões. `paginas.mjs` ganhou os instantes de 06/11 e do aviso. O estado sem sessão das Páginas, que usava a hora do PC e tinha deixado de cair no aviso, agora usa um relógio fixo, calculado dos dados, dois dias depois da última sessão. Os menus também são vistos nesse estado. `trailers.mjs` confere o link externo de cada sessão. `interacoes.mjs` lê o carrossel depois do giro de entrada. Os três testes que calculam o fim do catálogo contam também um fim explícito, se houver.

**Revisão.** Uma revisão independente, com cada achado verificado por outro revisor, deu 12 achados, e 6 se confirmaram e foram corrigidos. São eles: o estado sem sessão das Páginas, que tinha deixado de ser testado; a busca no DOU de Laranja Mecânica, dada como feita sem ter rodado (depois refeita no navegador, ver a seção 6); os números das portarias de Entrevista com o Demônio no relatório; o registro do cartaz de Rocky e a numeração de uma cena; o README, que ainda falava em 22 trailers; e esta seção, que os relatórios citavam antes de existir. Uma segunda revisão leu as duas correções de teste, achou as duas certas e sugeriu quatro reforços, todos aplicados e rodados. Uma terceira conferiu os números desta seção contra os logs e a coerência dos documentos. Levou a corrigir contagens e descrições desta seção; notas de trabalho e trechos superados pelas trocas de imagem no relatório das sessões; o sangue na briga de Eles Vivem, antes negado; o título no cartaz e o nome de Jergens em Rocky; o alcance da busca no DOU de Eles Vivem; um exemplo de data no topo deste arquivo; e o ENTER de reserva no README.

**O que não foi verificado nesta parte.** Safari, Firefox, aparelhos reais e a publicação na Vercel. Nenhuma medida com o PC sem carga. Os trailers tocaram a partir deste PC, no Brasil; fora do Brasil não foi testado.

### Abertura "o sinal encontra o cinema", 05/11/2026

Build final, com jogo aberto no PC. O ritmo foi ajustado olhando sequências de quadros reais: a carta parada por meio segundo antes da captura, o nome abrindo só quando a carta chega ao traço, e o preto do começo mais longo, para criar expectativa. A ordem é conferida pelo tempo das próprias animações e pelos pixels dos primeiros quadros.

| Verificação | Resultado | Observação |
|---|---|---|
| `abertura.mjs`, Edge sem janela | 46 de 48, e os tempos repetidos com a checagem nova da home: 8 de 8 | ENTER 5.807 ms depois do início da abertura (5.802 a 5.814) e 5.946 a 5.965 ms depois da navegação; home de 1.653 a 1.670 ms depois do clique. As duas reprovações eram a home mais rápida que a referência da Siena: essa checagem agora reprova só a mais lenta. Preto de 525 a 710 ms; nome parado de 1,30 a 1,52 s antes do ENTER, em todas as 16 visitas. Quadros a 1440 e 390 px, limpa e com cache, movimento reduzido, CSS lento, fonte lenta e muito lenta (na reserva, sem troca). Falhas de máscara, textura, `app.js`, tema e WebGL, e a volta dentro e depois da hora |
| `abertura-perfil.mjs`, Chrome sem janela | 30 visitas | O timer do ENTER atrasou no máximo 5 ms, e a preparação terminou pelo menos 5,1 s antes dele |
| `janela-real.mjs`, **Chrome e Brave reais** | 115 de 115 | Desktop a 1440 e 1536 px, limpa e com cache, com ENTRAR, home, tutorial e trailer. 2 de 16 visitas de fora, em rajada, com a janela sem desenhar |
| `janela-real.mjs --modo=celular` | 64 de 65 | A reprovação é só a regra de no máximo 1 em 4 visitas com a janela sem desenhar: 4 de 12, em rajada. Alternando a abertura anterior (`a55fb94`) e a nova em 40 navegadores com o mesmo celular emulado, deu 3 de 20 na anterior e 2 de 20 na nova, todos na mesma rajada: não vem da abertura |
| `janela-real.mjs --modo=calmo` | 85 de 85 | Movimento reduzido: preto, o nome branco aos 0,75 s e o ENTER aos 3,5 s. 2 de 12 de fora, em rajada |
| `identidade.mjs`, parte abertura | 41 de 41 | Cinco larguras: nome inteiro, 21 formas separadas, longe do ENTRAR; a captura do meio sai no instante do recorte, pelo relógio da própria animação |
| Saída pelo ENTRAR | Conferida | O nome se comprime numa linha a partir do aperto; soltando fora, ele volta; o botão direito não faz nada |

**Revisão.** Seis achados, todos corrigidos antes do commit: o gesto de saída que deixava o nome achatado quando o aperto não virava clique; o timer do ENTER contado do `app.js`, que com rede lenta viraria espera morta (agora conta do primeiro quadro da abertura, com o mínimo original de 3,5 s); o ENTER de reserva a 5,8 s na volta dentro da hora, sem abertura; o nome que saltaria à vista num ENTRAR apertado antes de ele abrir; o preto de 0,5 s com movimento reduzido, curto demais para a margem; e a captura do recorte tirada pelo relógio da carga, e não pelo da animação.

**Capturas.** O vídeo do ritmo completo, com a saída e a chegada à home, está em `reference/fase2/capturas/abertura-ritmo-1280.webm` e `abertura-ritmo-390.webm`, com uma folha de quadros do vídeo. As sequências de quadros reais do Chrome, do Brave, do celular, com cache e com movimento reduzido também estão lá.

**O que não foi verificado nesta parte.** Safari, Firefox e aparelhos reais. Rede lenta de verdade: só CSS e fonte atrasados pelo teste. A saída pelo teclado não tem o gesto antecipado, porque não há aperto antes do Enter; o nome se comprime enquanto a camada some.

### Abertura em aquisição de sinal e favicon transparente, 03/11/2026

Build final, com jogo aberto no PC. A ordem vem de duas fontes independentes: o tempo das próprias animações CSS, lido uma vez na hora do ENTER, e os pixels dos quadros, do primeiro quadro pintado ao primeiro com alguma luz (o ruído do monitor sobre o preto fica em 3, o limite é 12).

| Verificação | Resultado | Observação |
|---|---|---|
| `abertura.mjs`, Edge sem janela | 46 de 46 | ENTER 3.724 ms na visita limpa e 3.739 com cache, home 1.689 ms depois do clique. Em todas as 16 visitas: preto de 541 a 686 ms, nome parado de 906 a 1.053 ms antes do ENTER. Quadros a 1440 e 390 px, limpa e com cache, movimento reduzido, CSS lento, fonte lenta (1,5 s) e muito lenta (4,5 s). Falhas: máscara, textura, `app.js`, tema e WebGL bloqueados, e movimento reduzido |
| `janela-real.mjs`, **Chrome e Brave reais** | 115 de 115 | Desktop a 1440 e 1536 px, limpa e com cache: preto de cerca de 600 ms pelos pixels, ordem certa, home e tutorial. 2 de 16 visitas de fora, em rajada, com a janela sem desenhar |
| `janela-real.mjs --modo=celular` | 75 de 75 | Telefone de 390 px emulado na janela real, nos dois navegadores. 2 de 12 de fora, em rajada |
| `janela-real.mjs --modo=calmo` | 85 de 85 | Movimento reduzido: preto, o nome branco aparecendo, ENTER. 2 de 12 de fora, em rajada |
| `identidade.mjs`, parte abertura | 41 de 41 | Cinco larguras: nome inteiro e grande, 21 formas separadas (20 letras e o acento), longe do ENTRAR |
| `paginas.mjs`, parte marca | 30 de 30 | Favicon PNG: a forma de `simbolo.png`, cantos transparentes, legível sobre fundo claro (238 pixels destacados) e escuro (354). SVG: a mesma forma, com o halo em volta |
| Guias reais | Chrome e Brave | Perfis novos, sem cache de favicon. Tema claro, escuro e misto (interface escura com página clara): o símbolo aparece nos três, e no misto o halo o contorna |

**O ENTER não mudou.** O build anterior (commit `13cb041`) e o novo, um logo depois do outro, duas vezes, no Edge: anterior 3.723 e 3.714 ms na visita limpa, 3.726 e 3.726 com cache; novo 3.709 e 3.716, 3.726 e 3.738. Uma leitura isolada de 3.667 ms veio da máquina, não da abertura.

**Triagem.** A primeira revisão achou o símbolo escuro sumindo numa guia escura com a página clara, o PNG branco sumindo numa guia clara, as três cópias do nome empilhadas sem o tema e a troca de fonte com o ENTER na tela quando a fonte passa dos 3 s de bloqueio: todos corrigidos. A segunda achou o ouvinte da fonte num script deferido, que perderia o instante numa rede lenta, e a faixa do topo noutro relógio, que no Brave acendia até 330 ms antes da carta: os dois corrigidos. Os testes também foram corrigidos onde aprovavam sem provar: cópias sem a entrada, faixa sem espera, fonte não conferida, emulação de celular que não pegava na primeira visita do Brave.

**O que não foi verificado nesta parte.** Safari, Firefox e aparelhos reais. O favicon no Safari, que até a versão 18 usa o PNG. A janela anônima com o Windows claro foi reproduzida por opções de linha de comando do Chrome, não com o tema do Windows trocado.

### Volta à home: home, EXPLORAR, sessão, logo, home

**Causa.** Os 16 `:has()` de `tema-sinal.css`, em 12 regras. Com eles, a montagem da home gastava segundos em `Document::recalcStyle`. A explicação provável é que cada inserção invalidava o estilo do documento inteiro: o efeito foi medido, o mecanismo por nó não. O perfil culpava o ticker do GSAP com "layout forçado"; o rastro mostrou `Document::recalcStyle`. Testes A/B por grupo de regras não mostraram ganho em nenhum grupo isolado, só ao tirar todos. Os 25 `:has()` do `main.css` original ficaram, sem custo mensurável.

**Causas menores, corrigidas também.** 22 chamadas de `texImage2D` a cada volta, somando de 360 a 560 ms, quase todas num mesmo quadro, porque cada imagem virava textura de novo; agora, nenhuma na volta. O WebGL também não soltava filmes nem assinaturas de quadro antigos, e a carga de uma página já trocada continuava rodando.

**Maior pausa, em ms (mediana).** Janelas reais, perfil novo, build anterior e final um logo depois do outro, nas mesmas condições.

| Caminho | Antes | Depois | Pior caso depois | n depois |
|---|---:|---:|---:|---:|
| Chrome, visita limpa, primeira volta | 1.853 | 153 | 189 | 2 |
| Chrome, visita limpa, voltas seguintes | 1.986 | 153 | 239 | 4 |
| Chrome, com cache, primeira volta | 1.845 | 233 | 283 | 2 |
| Chrome, com cache, voltas seguintes | 1.881 | 214 | 267 | 4 |
| Chrome, entrada direta na sessão | 1.873 | 545 | 545 | 1 |
| Brave, visita limpa, primeira volta | 2.017 | 178 | 178 | 1 |
| Brave, visita limpa, voltas seguintes | 1.967 | 203 | 239 | 4 |
| Brave, com cache, primeira volta | 2.264 | 587, ver abaixo | 1.006 | 2 |
| Brave, com cache, voltas seguintes | 2.211 | 217 | 311 | 2 |
| Brave, entrada direta na sessão | 2.253 | 378 | 450 | 2 |

Na linha do Brave com cache, 587 é a média de 167 ms e 1.006 ms, e o segundo valor é uma volta com a janela sem desenhar que o critério do teste não pegou. Mais cedo no mesmo dia, nas mesmas condições anotadas, com tudo mais lento por causa não medida e antes dos últimos ajustes da revisão, o build anterior parava de 3,2 a 4,4 s, e o novo, de 0,16 a 0,52 s.

**O que se vê.** Nos quadros gravados da mesma volta no Chrome, o maior intervalo sem imagem nova cai de 2.256 ms para 283 ms (306 ms no Brave). Antes, a tela ficava escura de 0,37 s a 3,2 s, e o cartão completo aparecia em 4,4 s. Agora ela fica escura de 0,38 s a 1 s, e o cartão completo aparece em 2,2 s. Esse trecho escuro é a coreografia original do bundle, com os quadros andando. Nada foi acrescentado: nem carregador, nem atraso artificial.

**Janela sem desenhar.** Com o jogo aberto, de vez em quando o site inteiro passa a desenhar a 1 quadro por segundo: a home leva 15 s para abrir e o tutorial não sai a tempo. As voltas com 4 ou mais intervalos de cerca de 1 s ficam fora das medianas e são contadas à parte. Nas primeiras medições o caso pesou contra o build novo (7 de 56 voltas e 4 de 16 visitas, contra 1 de 56 e 0 de 16), então ele foi tirado a limpo com 48 navegadores novos, alternando os dois builds. Deu **4 de 24 no build anterior e 2 de 24 no final**, todos em rajada, das 16:18 às 21. As mudanças desta rodada não causaram isso, e a diferença anterior era amostra pequena. No mesmo navegador, a página em branco ficou sempre acima de 130 quadros por segundo, antes e depois do site. Nenhuma outra página que desenha foi medida, então não se sabe se o caso depende do WebGL deste site, e a causa não foi investigada. Sem o caso, a abertura rodou a 180 q/s no final, contra 170 no anterior, e a home a 180 q/s nos dois.

**Fora de propósito.** Reaproveitar o HTML dos títulos entre as voltas e arredondar as escritas por quadro: a pausa que sobra já cai na tela quase preta, e os dois mexem em mais código do bundle.

**Capturas.** Abertura (sequências de quadros no Chrome, no Brave, no celular, com cache e com movimento reduzido), favicon nas guias, cartão, trailer, cursor, rodapé e as folhas de quadros da volta à home, antes e depois, estão em `reference/fase2/capturas/`.

**Triagem da bateria final.** Duas falhas de teste, resolvidas assim:

- `trailers`, "terceiro Tab entra no player": defeito real em `local-trailer.js`. O foco leva alguns milissegundos para cruzar para o iframe, e o `keyup` chegava nesse intervalo. O site entendia que o foco não tinha entrado no player e o devolvia ao diálogo. Na rodada anterior o teste passava, talvez porque o recálculo dos `:has()` atrasava a tecla sintética; isso não foi medido. Corrigido, e o teste agora cobre também a tecla presa por 80 ms e o caminho de entrar, sair com Shift+Tab, clicar no player e fechar com Escape.
- `janela-real`, 2 de 92 numa visita do Chrome ("tutorial não saiu" e a seta não trocou): compatível com a janela sem desenhar descrita acima, embora o log dessa visita, sem o novo medidor, só mostre 52 q/s até a home e 5,6 s para abri-la. Repetindo 10 visitas, duas vieram a 1 q/s, com a home em 15 s e o tutorial preso; as outras 8 passaram, com 104 a 170 q/s. O teste agora mede os quadros por segundo e conta esse caso à parte, aceitando no máximo 1 de cada 4 visitas. Na comparação dos builds, uma das quatro corridas ficou acima desse limite, 4 de 8, numa rajada; as outras três deram 53 de 53 e nenhuma falha no restante.

**Triagem das falhas de Páginas.** Na bateria de 02/11, 32 de 3.294 checagens falharam, todas em "nenhum texto cortado".

- Reais, corrigidas em `tema-sinal.css`: o título do Sobre em qualquer tela abaixo de 768 px, com as letras visivelmente cortadas embaixo, porque o original desce cada linha .4rem e o `main.css` reduz o corpo a 4vw; e o `@` do e-mail do Contato, que perdia 1,5 px.
- Falso positivo, teste ajustado: o giro das letras do título da home, animação do original a cada 6 s; a cópia do rollover da 404, que o `clip-path` do tema esconde; as palavras do Sobre que correm com a rolagem; e a lista de filmes do menu, cortada pela própria caixa, que rola até o último item (conferido com a roda a 1440x900, 1536x730 e 1280x720).
- Os três cortes corrigidos antes, sem conferência, não reapareceram: til e cedilha nos rótulos das notas do celular, última letra do rodapé e letra do título da home.

**Triagem das interações.** Corrigido: o trailer não prende o foco depois de Tab e clique no player, Escape volta a fechar depois de clicar no player e de sair da tela cheia, o diálogo cabe em janela larga e baixa (a 2560x950 o player tem 1547x870), o seletor da sessão dupla não some com o celular deitado, os menus respondem a Espaço e Enter, o Tab não para em nada invisível e o ouvinte de teclado da Programação não sobrevive à saída da página.

Em 9 de 12 cenários de YouTube bloqueado, nenhum texto de erro aparece. Com vídeo apagado, restrição de idade e bloqueador, o YouTube ou o navegador mostram o próprio texto, que o site não consegue ler. O ícone de abrir no YouTube, junto do X, é a saída em todos, e é por isso que ele fica sempre à vista.

### O que não foi verificado

- Safari, Firefox, aparelhos reais e publicação de verdade na Vercel.
- **Chrome e Brave reais, além do caminho principal.** Neles rodaram abertura, tutorial, troca de filme, um trailer e a saída para o YouTube. Menus, filtro, teclado, toque e os outros 21 trailers rodaram só no Edge sem janela.
- **Programação em iPad.** Em emulação a 820x1180 a janela não anda de lado, a escala fica em 1 e os cartazes aparecem. O conteúdo de 4.150 px é recortado de propósito. Num iPad de verdade não foi visto.
- **Volta à home a partir da Programação** não foi medida: só o caminho por EXPLORAR e a entrada direta na sessão.
- **A janela sem desenhar** não foi explicada: só se sabe que não vem das mudanças desta rodada. Com o jogo fechado, o caso não foi medido nesta rodada.
- Os relatórios de pesquisa em `reference/fase2/relatorios/` ainda citam a Steam, "ARRASTE PARA VER" e as classes antigas da abertura. São registro da pesquisa e não são servidos.
- **Os tempos da rodada final foram medidos com jogo aberto.** Os números de PC parado na tabela da abertura são da rodada anterior, com a abertura antiga.
- O destino do X foi conferido uma vez, pelo endereço e pelo título da página. O X pode pedir login a quem abre sem conta.
- A Vercel pode manter por até 1 dia a versão antiga de `sem-sinal-*.webp` no cache de imagens depois do próximo deploy.

### Limites conhecidos desta rodada

- O cursor é um elemento da página: num travamento da thread principal, ele para junto. Nenhum movimento dele lê layout, e o laço de quadros dorme quando o anel alcança o ponto.
- No Firefox a barra de rolagem nativa continua na lista de filmes do menu, porque o seletor usado é o do WebKit.
- As leituras não andam sozinhas em janelas mais largas que o ciclo, cerca de 2.720 px, porque todos os cartões já estão à vista. Seguem manuais.
- As leituras pausam sozinhas, mas não têm botão visível de pausa. O critério 2.2.2 da WCAG não foi avaliado.
- Entrar direto numa sessão e voltar pelo logo ainda pausa mais que o caminho pela home, de 378 a 545 ms na maior pausa, porque a home monta do zero.
- Com o foco dentro do player, chegando por Tab, o Escape não chega ao site e o diálogo fica aberto: uma página não recebe teclas de um iframe de outra origem. Sai-se com Shift+Tab até o X, e os atalhos do YouTube continuam valendo.

### Herdado da estrutura original, sem alteração

- Com roda de mouse física, cada entalhe soma 0,06 de filme e o `update()` puxa 10% de volta por quadro: a roda mexe o rolo e não troca de filme. Trackpad, arrasto, setas e toque trocam.
- Escape só fecha o trailer e limpa o filtro; não fecha os menus nem o tutorial.
- No celular, o gesto que começa em cima do slider de leituras não rola a página, porque o bundle segura o `touchstart`. Rola pela margem.
- Entre 480 e 767 px de largura, a página inteira fica coberta por "Gire o aparelho para ver melhor". Isso pega celular deitado e tablet pequeno em pé.
- Os ouvintes de `resize` e de toque da Programação também ficam depois de sair da página. Nenhum efeito visto.
- `user-select:none` vem do CSS original e cobre quase todo o texto. O novo cursor não impede a seleção, porque ela já não existia nesses blocos.
- Com a home parada, a thread principal fica ocupada de 160 a 320 ms por segundo, no WebGL e nos tickers do bundle. Era assim antes e não entrou nesta rodada.

Do ícone do trailer, sem alteração: o clique com o botão do meio abre a aba e não fecha o diálogo. O nome acessível diz o filme e que abre outra aba.

## 8. Decisões que dependem do proprietário

- Aprovar os textos legais, que não são aconselhamento jurídico, e conferir os termos de uso do TMDB, de onde vêm as imagens.
- Publicar o `app.js` e o CSS originais da estrutura: nenhuma licença foi encontrada nos arquivos. Os áudios originais saíram do site em 10/11/2026 e ficam em `reference/retirados-fase2/assets/audio/`, fora do git, como os outros binários retirados; os de agora são montados com gravações em CC0 1.0 e uma acústica em CC BY 4.0, creditadas em `/termos/` e no `LICENSE`.
- Imagens com símbolos nazistas em `truth-treachery-2026` e `inglourious-basterds-2009`.
- Título "Verdade e Traição", como publicado, contra "Verdade & Traição", o oficial no Diário Oficial; títulos em inglês mantidos (`The Long Walk`, `The Running Man`, `The Menu`).
- Classificação etária de Laranja Mecânica: 18, a indicação mais restritiva entre as fontes brasileiras, porque a versão da sessão não está definida. Se a sessão usar a cópia restaurada e houver portaria dessa versão com 16, trocar o valor no JSON. Os detalhes estão em `reference/fase2/relatorios/classificacao-etaria.md`.
- Sessões de 10/12/2026: trailer de Advogado do Diabo oficial em 270p ou a cópia de 720p do Rotten Tomatoes; Sisu com o trailer da Sony britânica, em inglês, ou o da HBO Max Brasil, legendado, com a chamada da plataforma; a exceção de canal em Efeito Borboleta; a cena 9 de Demolição, com Chris apontando uma pistola para Davis; a montagem de Demolição, fora por repetir a direção; "Bruno" ou "Bruno Helldorf" em Sisu; e a cópia de Efeito Borboleta, se for a versão do diretor (cerca de 120 min, sem idade publicada). Detalhes em `reference/fase2/relatorios/sessoes-2026-12.md`.
- As leituras são de fontes secundárias: nenhum filme foi assistido por quem escreveu. Detalhes só de memória estão em `reference/fase2/relatorios/` e no registro da revisão.

