# Tema "Sinal" (Fase 1)

Camada visual que traduz a réplica da Siena para uma linguagem de sinal de vídeo, inspirada em barras SMPTE e no Filmes HD Online Grátis. Estrutura, DOM, rotas, textos, filmes, logo e runtime continuam os da réplica. A Fase 1 não migra nada do outro site.

## Onde está

| Arquivo | O que faz |
|---|---|
| `public/assets/css/tema-sinal.css` | Toda a camada: fontes, tokens, superfícies, tipografia, botões, marcas de sinal e preloader. |
| `public/assets/fonts/tema/` | Archivo (eixos de largura e peso) e JetBrains Mono, em WOFF2, licença SIL OFL. |
| `src/layouts/BaseLayout.astro` | Duas linhas de `preload` das fontes no `head` e o `<link>` do CSS no `body`, depois do CSS original. Todas com `data-local-replica`. |
| `tools/legado-siena/theme-snapshot.mjs` | Captura os cenários determinísticos, com a geometria de cada elemento em cada estado. |
| `tools/legado-siena/theme-diff.mjs` | Compara duas capturas: estrutura, layout, visibilidade, página e linhas de estado. |
| `tools/legado-siena/theme-sheet.mjs` | Monta as folhas de antes e depois. |
| `tools/legado-siena/theme-textwrap.mjs` | Compara o número de linhas de cada texto, com e sem o tema. |
| `tools/legado-siena/theme-gen-ch.cjs` | Gera o bloco 3b do CSS. |
| `backups/pre-fase1-tema.tar.gz` | Ponto de retorno de código e estilos (607 KB, 204 arquivos), sem os vídeos, as imagens e `reference/`. |

`app.js`, `webflow.css` e `main.css` não foram alterados. Nenhum elemento novo entrou no DOM: as faixas, as scanlines e a carta de barras são pseudoelementos. As únicas adições são as três tags acima, marcadas com `data-local-replica`.

### Desligar ou voltar

- Para desligar o tema: remova as três tags de `BaseLayout.astro` e rode o build.
- Para voltar o código ao estado anterior, na raiz do projeto:

```bash
tar -xzf backups/pre-fase1-tema.tar.gz
```

Isso restaura os arquivos que existiam antes. `tema-sinal.css`, `fonts/tema/`, `docs/TEMA.md` e as ferramentas `theme-*` são novos: continuam na pasta, sem efeito, até serem apagados à mão.

## Tokens

Definidos no bloco 1 do CSS. Os valores da base e das barras foram medidos no Filmes HD Online Grátis, no Chrome real.

| Token | Valor | Uso |
|---|---|---|
| `--sinal-preto` | `#050506` | Fundo da página. |
| `--sinal-superficie-1` a `-3` | `#0a0b0c`, `#101113`, `#17191b` | Onde era o papel creme, do mais fundo ao mais elevado. |
| `--sinal-ingresso` | `#1e2124` | Corpo dos ingressos. Mais claro que as superfícies, para a silhueta e os furos aparecerem. |
| `--sinal-linha`, `--sinal-linha-forte` | `#23262a`, `#33373c` | Linhas contínuas. |
| `--sinal-linha-tracejada` | `#5c6168` | Tracejados, que precisam de mais luz para ler como linha. |
| `--sinal-texto`, `-2`, `-3` | `#e8e9ea`, `#9ba0a6`, `#868c93` | Texto principal e dois níveis atenuados. |
| `--smpte-*` | barras a 75% (`#c0c0c0`, `#c0c000`, `#00c0c0`, `#00c000`, `#c000c0`, `#c00000`, `#0000c0`) | Faixas e carta de barras. |
| `--acento-*` | `#45d145`, `#d6d63b`, `#3bd6d6`, `#e85ae8`, `#f0564b` | As mesmas cores, clareadas para ler sobre o preto. |

As cores só entram por função:

| Token de função | Cor | Onde aparece |
|---|---|---|
| `--cor-ativo`, `--cor-ativo-fundo` | verde | Modo ligado no Work, marcador do carrossel, filme atual no menu, foco, seleção de texto, cursor da newsletter, hover de ENTER, EXPLORE, CLOSE e do cartão ALL WORK (neste, só contorno e texto). |
| `--cor-navegacao` | ciano | Hover de links, menus e linhas do menu rápido. |
| `--cor-gravacao` | vermelho | Play, trailer, EMAIL US, rótulo de Contact, hover das críticas, erro de formulário. |
| `--cor-destaque` | amarelo | Rótulos de seção sobre superfície nos estudos de caso, como nas fichas de referência. |
| `--contato-fundo` | preto | Fundo de Contact, que era vermelho no original. Mudar este token devolve a cor à página. |

Outros tokens: `--faixa-smpte` e `--faixa-altura` (a faixa de 7 barras), `--scan-alfa`, `--vinheta-alfa`, `--ruido`, `--aberracao`, `--font-display`, `--font-display-leve`, `--font-texto` e `--font-rotulo`. O bloco original (`--black`, `--white`, `--red`, `--gold`, `--gray`) aponta para esses tokens.

## Tratamentos

- **Barras:** só em três lugares: a faixa de 3 px no topo de todas as páginas, a faixa de separação no rodapé e a microbarra de 22 px do cursor. A abertura da home é a exceção: a TV liga na carta inteira, as sete barras entram nas letras e, no fim, saem do acento e pousam no chão. A imagem do link (`public/og/padrao-v3.jpg`) segue a abertura: as barras são o rastro das letras e a luz que sai da TV.
- **Cursor:** uma mira de calibração em `local-cursor.js` e no bloco 8c de `tema-sinal.css`, com anel, ponto central e a microbarra. O ponto fica exatamente sob o mouse, e o anel o segue com um pequeno atraso. Muda para link, arrasto, play e setas. Com toque, movimento reduzido, contraste alto e cores forçadas, volta o cursor do sistema.
- **Monitor:** scanlines a 4%, vinheta leve e um ruído estático quase invisível, num único pseudoelemento fixo do `body`, sem animação e sem `mix-blend-mode`. Essa camada fica sobre tudo, inclusive os filmes, que não recebem nenhum outro filtro. A força está em `--scan-alfa`, `--vinheta-alfa` e no `slope` de `--ruido`.
- **Títulos grandes:** um desvio de cor de 0,012 em nas bordas, como no site de referência.
- **Abertura:** "Convergência", uma cena em WebGL2 com som opcional. Está na seção [Abertura](#abertura).
- **Favicon:** a forma da máscara, com transparência e um halo de 1 px no tom contrário. Pelo SVG, branca com o sistema no escuro e quase preta no claro; o halo contorna a forma quando a guia e a página discordam do tema.
- **Sons:** peças de televisores gravadas de verdade, recortadas por `tools/gerar-sons.mjs` e tocadas por `local-som.js`, só em computador com mouse. O clique nos botões de ação é o seletor de canais de uma TV portátil Sharp dos anos 70 andando uma posição: são sete giros, um para cada barra da carta, em ordem. Abrir o menu é a tecla do painel de uma TV analógica, apertada; fechar é a mesma tecla, solta. COM SOM e SEM SOM são a chave de força da mesma Sharp, e ao desligar ela é a última coisa que se ouve. Passar o ponteiro não faz som. O mesmo gesto nunca toca a mesma tomada duas vezes seguidas, e nenhum som de interface tem nota: a nota pertence à abertura. O botão COM SOM / SEM SOM fica no rodapé do menu principal, ao lado do copyright (bloco 7f).
- **Ingressos:** silhueta, furos e tracejado preservados, em cinza escuro em vez de creme. O hover usa as cores de função.
- **Timecode e canal:** o tempo do player e os números do menu (01, 02, 03) passaram para a letra mono. Não há timecode correndo nem marca de canal fixa.
- **Ritmo dos estudos de caso:** o corte entre o antigo papel e as seções pretas virou um fio neutro de 1 px, em `box-shadow`, sem ocupar espaço.
- **Impressão:** o bloco 9 tira as marcas de monitor e troca os tokens por tinta sobre papel.

## Abertura

**A ideia.** Uma TV de tubo liga na carta de barras da SMPTE e perde o sincronismo. A imagem que sobe no lugar dela é a sessão: o nome do site, recortado numa parede preta, com três lâmpadas atrás. Vermelho, verde e azul são os canhões da TV, e as sete cores da carta são as sete somas possíveis deles; por isso as cores do chão nascem da luz, e nenhuma é pintada. No fim a TV desliga num fio de luz, o fio entra no acento do Á, e a luz branca sai dele em sete barras de borda dura, que descem e dobram no chão até virar a carta de novo.

**O prisma, do nosso jeito.** O que separa a luz é o acento, que é a letra que faltava. O que sai não é um arco-íris: são as sete barras, chapadas, na ordem da carta, com a faixa trocada e a de baixo. Fica fora qualquer coisa que lembre a capa famosa: triângulo, espectro contínuo, leque simétrico para a direita e fio branco vindo da esquerda no quadro de repouso.

| Segundo | O que acontece | Constante em `TEMPOS` |
|---|---|---|
| 0 | Preto total, inclusive a faixa do topo | |
| 0,5 | A TV abre a partir de um fio. Chuvisco, depois a carta, primeiro em preto e branco e em seguida com a cor travada, num tubo 4:3 de cantos redondos | `liga` |
| 1,9 | A carta perde o sincronismo: o azul e o verde caem, o quadro entorta e rola | `solta` |
| 2,2, 3,05 e 3,9 | O quadro seguinte já é a sala vermelha, e a janela 4:3 abre até a tela inteira. Verde e azul entram um tempo depois do outro, e no chão aparecem amarelo, ciano, magenta e branco | `vermelha`, `verde`, `azul` |
| 4,75 | A câmera já recuou e as letras do chão se leem; a luz quase some | `folego` |
| 5,175 | O nome acende com as sete barras dentro, os canhões fora de lugar e sem o acento: GRATIS | `quase` |
| 5,6 | Os três canhões se juntam e as bordas ficam limpas | `fecha` |
| 6,025 | A TV desliga: a imagem achata num fio na altura do acento, e a metade direita dele recolhe | `desliga` |
| 6,875 | No escuro e no silêncio, um pulso corre pelo fio | `feixe` |
| 7,3 | O pulso toca o acento. O nome inteiro acende em branco, e as barras saem uma a uma, a cada 0,07 s (`PASSO`) | `trava` |
| 7,7 a 9,5 | O fio some para dentro do acento, a carta termina de pousar no chão e as cores voltam aos feixes | |
| 8,15 | ENTRAR, a faixa do topo e "Rever com som" | `enter` |

No clique, a câmera mergulha pelo acento, as sete barras se abrem em volta dele como uma roda de cores e viram branco. A luz toma a tela, esfria como um filamento (branco, âmbar, brasa) e os filmes da home surgem de dentro dela. A home é montada por baixo desde 0,28 s depois do clique, escondida pela própria luz.

**Os defeitos são de TV, nunca de fita.** Linhas de varredura, vidro curvo, chuvisco, cor com menos definição que o brilho e escorrida para a direita, xadrez de subportadora onde a cor muda, perda de sincronismo e o fio ao ligar e desligar. Nada de VHS: sem rasgo, sem faixa de rastreio, sem data no canto.

**A trilha** é uma orquestra que afina pela televisão. A TV dá o tom de 1 kHz da carta, que é um si, e os músicos procuram essa nota. Não há melodia nem acorde: até o ENTRAR tudo é si, em oitavas, e o que muda é quem toca, onde está e o quanto está fora do lugar.

- **As três lâmpadas são três chaves e três naipes.** Vermelho são os violoncelos, verde as violas, azul os violinos. Cada um entra desafinado, dentro do alto-falante da TV, e sai dele enquanto a janela 4:3 se abre.
- **A convergência se ouve.** No nome sem acento, três sopros desafinados, um por canhão, batem entre si; quando as cores se juntam, viram uma nota só.
- **O acento é o primeiro ataque.** Até a trava ninguém ataca uma nota, só entra nela. O Á é o primeiro golpe de arco da peça, com a orquestra inteira.
- **As sete barras são as sete somas dos três naipes**, como na luz: o branco são todos, o amarelo são violoncelos e violas, e assim por diante. Em cada uma gira um canal do seletor da Sharp, os mesmos sete giros que depois respondem aos cliques no site.
- **O ENTRAR muda o chão, não a nota.** O clique é a chave da TV. O si continua, e quando a luz toma a tela o contrabaixo desce ao mi, que ninguém tocou antes.

Só são gerados o tom da carta, que na vida real também é um seno, e um sopro de sala quase inaudível. O resto são instrumentos e aparelhos gravados, na acústica medida do Dixon Studio Theatre, em York (crédito em `/termos/` e no [LICENSE](../LICENSE)). Enquanto a imagem está na TV, o som sai de um alto-falante pequeno, em mono; na trava ele se abre na sala. Fica fora o que faz uma trilha parecer trailer: respiro invertido, grave de impacto, varredura de filtro, arpejo e cauda longa artificial.

**Arquivos**

| Arquivo | O que faz |
|---|---|
| `src/pages/index.astro` | O script do `head` cria o worker e o canvas antes de tudo: a máscara baixa e a cena compila enquanto a página carrega. |
| `public/assets/js/local-abertura-cena.js` | A cena, num worker com `OffscreenCanvas`: shaders, roteiro (`TEMPOS`, `FORMATOS`), níveis de qualidade e o laço de quadros. A tarefa longa do `app.js` não a segura. |
| `public/assets/js/local-abertura.js` | Na página: escolhe o modo, mostra o ENTRAR, trata pular, rever, a saída e as falhas. Expõe `window.__abertura`. |
| `public/assets/js/local-abertura-som.js` | Toca a trilha. Só é baixado depois de um gesto com som, ou quando o mouse chega ao ENTRAR. A primeira parte vai do começo ao silêncio; a segunda, do silêncio em diante; a terceira é a saída. A segunda entra na hora que o worker avisa, e por isso a trava soa junto com a imagem mesmo se a cena atrasar. |
| `public/assets/audio/trilha-a.mp3`, `-b`, `-saida` | A trilha, 445 KB ao todo. A saída traz a chave da TV sozinha no começo, porque ela responde ao clique, e a música 0,4 s depois, porque ela segue a imagem. |
| `tools/gerar-trilha.mjs`, `tools/lib/mesa.mjs` | A partitura e a mesa que lê as gravações, acerta a afinação, põe cada som no teatro e mistura. Confere volume, picos, silêncio antes do fio, a trava como maior momento, o ataque do acento, os sete giros por cima da orquestra, a convergência dos sopros e que o mi só chega na saída; se algo falha, nada é trocado. `TRILHA=<pasta>` grava os WAV, com a trilha inteira num arquivo só, para ouvir. |
| `tools/fontes-som.mjs`, `tools/lib/fontes-som.json` | De onde vem cada gravação, de quem é e com que licença. Confere as que estão em `reference/sons/fontes/` (fora do git) e baixa as que não pedem conta. |
| `public/assets/css/tema-sinal.css`, bloco 7 | O lugar do canvas, o ENTRAR e as versões do nome em HTML. |
| `tools/gerar-abertura.mjs` (`npm run abertura`) | Gera as duas máscaras do nome a partir da fonte e mede os quatro cantos do acento, por onde a câmera entra. Falha se `FORMATOS` estiver diferente e imprime os números do cartaz em CSS. |

**Modos**, escolhidos por `local-abertura.js` e escritos em classes do `html`:

- `gl`: a cena. O worker mede quanto custa um quadro pesado, com a tela ainda preta, e escolhe entre cinco níveis (resolução, passos da névoa, grãos de poeira). Durante a abertura só desce de nível se os quadros atrasarem **e** a medição confirmar que a placa é a causa.
- `css`: sem worker, sem WebGL2, sem placa de vídeo, sem a máscara ou com uma placa lenta demais. Três cópias do nome, vermelha, verde e azul, chegam de longe e se somam no branco, e as sete barras descem do acento e dobram no chão. Dura 5 s.
- `calma`: movimento reduzido ou cores forçadas. O nome branco e as barras aparecem devagar, parados, e o ENTRAR vem aos 3,5 s.
- `vista`: volta dentro de 1 h. Nada toca.
- Sem nenhum script, o CSS acende o nome branco sozinho aos 4,5 s. Se o controle chegar depois disso, a tela fica como está e o ENTRAR vem em seguida.

**Gestos.** Uma tecla, um clique ou um toque antes do ENTRAR leva ao fio de luz, meio segundo antes da trava, sem entrar no site. Volume, mídia, Tab e atalhos não contam. "Rever com som" toca tudo do começo. O som segue as regras de `local-som.js`: nada antes de um gesto, nada no toque (a não ser que a pessoa peça o som) e nada com SEM SOM.

**Limites que valem para qualquer mudança**

- Mais de três clarões por segundo só em área pequena. A medição dos quadros, por célula de 1/48 da tela, dá até 3,5 por segundo em no máximo 2% dela, deitada, em pé e na saída; a WCAG 2.3.1 aceita uma área pequena de clarões.
- O preto de antes de a TV ligar é preto de verdade: numa aba de fundo, é ele que fica na tela.
- Seis segundos depois do ENTRAR a câmera e a luz começam a frear, e aos quatorze o canvas para de desenhar.
- Mudou um tempo em `TEMPOS`: rode `node tools/gerar-trilha.mjs`, confira `EMENDA`, `TRAVA`, `SAIDA` e `MUSICA` em `local-abertura-som.js` e acerte `ENTER_MS` em `local-preloader.js`. Os testes leem os tempos da própria cena. Mudou o nome, a fonte ou o vão entre as linhas: rode `npm run abertura`.
- O formato em pé (largura menor que 0,9 da altura) tem máscara e câmera próprias: três linhas da mesma largura, como um cartaz. Nele as barras pousam acima do ENTRAR: a página mede onde o botão começa e manda à cena, que sobe o nome e encurta a carta quando a tela é baixa.

## Tipografia

| Antes | Depois | Por quê |
|---|---|---|
| Neue Brucke | `Sinal Display`: Archivo 800, largura 77% | Largura média igual à original. |
| Neue Brucke, títulos da home e do Work | `Sinal Titulo`: Archivo 800, largura 75%, sem kerning | O bundle divide esses títulos em letras, que perdem o kerning. Assim a linha medida é a linha final. |
| Neue Brucke, números do menu | `Sinal Numero`: JetBrains Mono 500 com as métricas da Neue Brucke | Mono como número de canal, sem mudar a altura da linha. |
| Neue Brucke em rótulos e textos pequenos, até cerca de 25 px | `Sinal Display Leve`: Archivo 600, largura 82% | O peso 800 empasta em tamanhos pequenos. |
| NB International | `Sinal Texto`: Archivo 400, largura 101%, com a faixa de pesos | Mantém o negrito das páginas legais. |
| P22 Parrish Roman | `Sinal Rotulo`: JetBrains Mono 500 | Rótulos de transmissão. |

Cada família usa `ascent-override` e `descent-override` da fonte que substitui, então as caixas de texto têm a mesma altura e o mesmo alinhamento.

**Unidade `ch`:** o CSS original usa `ch` em 37 regras de largura, e `ch` depende da largura do "0" de cada fonte. O bloco 3b repete essas regras em `em`, com a proporção da fonte original (`--ch-display` e `--ch-texto`), na mesma ordem e nos mesmos breakpoints. Ele é gerado por `tools/theme-gen-ch.cjs`.

**Corrida entre fontes e runtime:** no build original, o `app.js` dividia os títulos antes de a fonte carregar, às vezes com a métrica da fonte de reserva, e isso mudava as quebras no celular em visitas sem cache. O kit de comparação sempre esperou as fontes. Com o `preload` do tema, a fonte chega antes e a divisão usa a letra real, que é o mesmo estado comparado pelo kit. Numa conexão muito lenta a corrida ainda pode acontecer, porque o bundle divide as linhas uma vez só. Para isso, os títulos têm uma reserva local, `Sinal Reserva` (Arial a 84%), com largura parecida.

## O que a Fase 2 aproveitou

- Paleta e fontes ficam nos blocos 0 e 1, sem valor preso a um filme.
- Títulos, nomes e imagens vêm do conteúdo. O tema não tem texto próprio, exceto o que está no DOM da réplica.
- `Sinal Titulo` e os ajustes de `letter-spacing` do bloco 3 foram medidos com os títulos da Siena. Na Fase 2 os títulos mudaram: os ajustes foram refeitos no bloco 3d, e `tools/testes/paginas.mjs` confere corte e quebra nos títulos novos.
- O logo é o símbolo em máscara mais o nome em texto (bloco 7d), e o tema define a cor dele.
- `--sinal-linha`, `--sinal-texto-3` e `--acento-magenta` fazem parte da paleta medida e ainda não têm uso. Ficaram reservados para a Fase 2.
- As fontes são o recorte latino, que cobre os acentos do português.
