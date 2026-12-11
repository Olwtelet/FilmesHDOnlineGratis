# Faixa do topo das páginas de sessão

10/12/2026. Os recortes de `imagens.topo` de cada sessão, a pedido do proprietário: a imagem do alto da página aparecia
"meio aleatória, mal encaixada", com o peito das pessoas e as cabeças cortadas. O procedimento e as medidas da faixa estão em
`docs/FASE2.md`, seção 4, "Faixa do topo".

Todos os stills são os que a sessão já usava (o `hero`, a imagem da direção ou uma das cenas), baixados no tamanho
original do TMDB. Nenhuma imagem nova entrou no cadastro. Nada com nudez, sangue ou cena do final.

A coluna "origem e recorte" dá o papel do still no cadastro e o tamanho do recorte em pixels do original. Os recortes
exatos, em frações, estão em `src/data/sessoes/<slug>.json`.

| Sessão | Deitada: origem e recorte | O que mostra | Em pé: origem e recorte | O que mostra |
|---|---|---|---|---|
| a-clockwork-orange-1971 | direção, 2301x959 | os quatro drugues em silhueta no túnel | direção, 922x1152 | os mesmos, mais perto |
| bugonia-2025 | cena-10, 3840x1600 | dois apicultores no campo das colmeias | cena-10, 1728x2160 | os mesmos |
| demolition-2015 | cena-06, 2242x934 | Davis de óculos escuros e fones | cena-06, 807x1009 | o mesmo |
| django-unchained-2012 | cena-09, 2962x1234 | Schultz e Django deitados na encosta, com o rifle | cena-09, 1333x1666 | Django com o rifle |
| doctor-sleep-2019 | direção, 1920x800 | o triciclo no corredor do Overlook | direção, 864x1080 | o mesmo |
| eyes-wide-shut-1999 | cena-09, 3840x1600 | as figuras de capa no tapete vermelho | cena-09, 1728x2160 | as mesmas |
| inception-2010 | cena-07, 2844x1185 | Cobb e Ariadne numa rua de Paris | cena-07, 1127x1408 | Ariadne |
| inglourious-basterds-2009 | cena-03, 2708x1128 | a fachada do cinema Le Gamaar | cena-03, 1218x1523 | a mesma |
| late-night-with-the-devil-2023 | direção, 2799x1166 | Jack ao lado da câmera do estúdio | direção, 1210x1512 | Jack |
| limitless-2011 | cena-10, 1894x789 | Eddie entre as letras que caem | cena-10, 760x950 | o mesmo |
| lord-of-war-2005 | direção, 1790x746 | o avião de carga e Yuri | direção, 864x1080 | Yuri sentado |
| no-country-for-old-men-2007 | cena-07, 1920x800 | o deserto, um homem e a caminhonete | cena-07, 864x1080 | os mesmos |
| obsession-2026 | cena-10, 3840x1600 | o bilhete "One Wish Willow" nas mãos | cena-04, 717x896 | o rosto de Bear |
| pulp-fiction-1994 | cena-10, 2502x1042 | Mia e Vincent no conversível | cena-10, 900x1126 | Mia |
| ready-or-not-double-feature-2026 | cena-12, 2592x1080 | as duas irmãs | cena-12, 1210x1512 | a irmã da esquerda |
| rocky-1976 | cena-14, 1781x742 | o ringue visto de cima, com as estrelas | cena-14, 802x1002 | o mesmo |
| sisu-2022 | direção, 1422x592 | a silhueta diante das chamas | direção, 640x800 | a mesma |
| the-butterfly-effect-2004 | cena-04, 3840x1600 | as duas crianças nas janelas | cena-04, 1210x1512 | Kayleigh |
| the-devils-advocate-1997 | direção, 1790x746 | Kevin e Milton diante do tribunal | direção, 717x896 | Kevin |
| the-hateful-eight-2015 | cena-10, 1920x800 | a diligência na neve | cena-10, 864x1080 | a mesma |
| the-inheritance-2025 | cena-11, 2933x1222 | Becket de sobretudo, com luzes desfocadas atrás | cena-11, 1210x1512 | o mesmo |
| the-lobster-2015 | direção, 3000x1250 | o casal na estrada da montanha | direção, 1350x1688 | o mesmo |
| the-long-walk-2025 | cena-14, 3000x1250 | a fila de caminhantes na estrada | cena-14, 1350x1688 | a mesma |
| the-menu-2022 | cena-08, 2799x1166 | o chef à mesa de montagem dos pratos | cena-08, 960x1200 | o chef |
| the-running-man-2026 | cena-05, 3451x1438 | Ben no estúdio, entre os guardas | cena-05, 1210x1512 | Ben |
| they-live-1988 | cena-06, 1458x608 | o outdoor OBEY | cena-12, 654x818 | o âncora alienígena na TV |
| truth-treachery-2026 | direção, 3088x1287 | o rapaz de óculos junto à janela | direção, 1244x1555 | o mesmo |
| under-the-silver-lake-2018 | cena-12, 1659x691 | Sam no pedalinho do lago | cena-13, 1536x1920 | Sam no chão vermelho, olhando para cima |
| v-for-vendetta-2005 | cena-09, 1988x828 | a máscara de V diante das cortinas vermelhas | cena-09, 899x1124 | a mesma |
| vivarium-2019 | cena-08, 3840x1600 | a casa flutuando | cena-08, 1728x2160 | a mesma |
| war-dogs-2016 | cena-05, 1800x750 | os dois no corredor | cena-07, 768x960 | Efraim com a mão na testa |
| what-you-wish-for-2023 | cena-03, 3127x1303 | Ryan diante do vale | cena-03, 1407x1759 | o mesmo |

## Como a escolha foi feita

- Para cada sessão, os stills do cadastro foram vistos em folhas com grade. Saiu o que tem o assunto no meio da altura do
  quadro e cabe numa faixa larga sem aproximar muito.
- Cada recorte foi simulado nas faixas que a página desenha, e depois fotografado no Edge, na página real, a 2000x825,
  1440x900, 1280x720, 390x844 e 768x1024, nas 32 sessões.
- Trocas feitas depois de ver a página real:
  - Pulp Fiction: a cena da lanchonete cortava os olhos dos dois na faixa estreita; voltou o conversível.
  - Entrevista com o Demônio: a cena do palco cortava a cabeça de Jack; voltou o still da câmera, com Jack no centro.
  - Em pé, em Cães de Guerra e O Mistério de Silver Lake, o still deitado só mostrava o tronco no tablet; o recorte em pé
    passou a sair de outra cena do cadastro.
- Originais com pouca resolução, aceitos porque o still é o melhor do cadastro para a faixa: Sisu (1422 px de largura) e
  Eles Vivem (1458 px). Na janela de 2000 px, eles aparecem ampliados cerca de 1,7 vez.
