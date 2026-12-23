// Abertura da home, "Convergência": a cena em WebGL2 e o roteiro dela. Roda num worker, num OffscreenCanvas, para a tarefa
// longa do app.js não tirar quadro nenhum da abertura; quem o cria e fala com ele é local-abertura.js. Conceito, tempos e
// limites em docs/TEMA.md, "Abertura".
//
// Um projetor de três tubos tem três lâmpadas, vermelha, verde e azul, que precisam ser alinhadas antes da sessão. O nome do site é
// um recorte numa parede preta. As três lâmpadas acendem atrás dela, fora de lugar: a luz atravessa as letras, corta a névoa e cai
// no chão. Onde duas se cruzam nascem o amarelo, o ciano e o magenta, e onde as três se somam, o cinza: são as sete barras da carta
// de teste, e nenhuma delas é pintada. Quando as lâmpadas coincidem, a soma é o branco. Falta o
// acento do Á: ele abre sozinho, no escuro, e é dele que a luz sai para o nome inteiro. Na saída, a câmera entra por ele.
//
// Nada aqui é imagem pronta: cada ponto da névoa e do chão pergunta às três lâmpadas se a reta até elas passa por uma letra. A única
// textura é a máscara do nome (tools/gerar-abertura.mjs): no canal vermelho o nome sem o acento do Á, no verde só o acento.
(function (raiz) {
  'use strict';

  // ---------------------------------------------------------------------------------------------------------------- sombreadores
  const VERT = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;

  // O mundo: a parede é o plano z=0, o chão é y=0, as lâmpadas ficam em z<0 e a câmera em z>0.
  const COMUM = `#version 300 es
precision highp float; precision highp sampler3D;
uniform vec2 uRes; uniform float uT, uQuadro;
uniform vec3 uCam, uFrente, uDireita, uCima; uniform float uFoco;
uniform sampler2D uMasc; uniform vec4 uNome;      // meia largura, meia altura, altura do centro, texels por unidade
uniform float uAcento;                            // o acento do Á: fechado em 0, aberto em 1; acima disso, mais forte que as letras
uniform vec3 uLamp[3]; uniform vec3 uPot, uObt;   // posição, potência e obturador de cada lâmpada (vermelha, verde, azul)
uniform float uNevoa, uDisco;                     // densidade da névoa; raio da lâmpada, que dá a penumbra
uniform sampler3D uRuido;
// as primárias vazam um pouco umas nas outras, como as de um tubo de verdade, e a soma das três é branco exato
const mat3 TINTA=mat3(.87,.075,.045, .075,.835,.10, .055,.09,.855);
vec2 recorte(vec2 q, float lod){                  // x: o nome sem o acento; y: só o acento
  vec2 uv=vec2(q.x/uNome.x,-(q.y-uNome.z)/uNome.y)*.5+.5;
  vec2 b=.5-abs(uv-.5), e=exp2(lod)*1.5/vec2(textureSize(uMasc,0));
  if(min(b.x,b.y)<=0.) return vec2(0.);
  vec2 m=textureLod(uMasc,uv,lod).rg, f=smoothstep(vec2(0.),e,b);
  return m*f.x*f.y;
}
uniform vec4 uAvanco;                             // a onda que sai do acento: centro, raio, e quanto passa de luz onde ela ainda não chegou
float mascara(vec2 q, float lod){
  float onda=uAvanco.w<1.?mix(uAvanco.w,1.,1.-smoothstep(uAvanco.z-1.6,uAvanco.z,distance(q,uAvanco.xy))):1.;
  return dot(recorte(q,lod),vec2(onda,uAcento));
}
vec3 raio(vec2 px){ vec2 p=(px*2.-uRes)/uRes.y; return normalize(uFrente*uFoco+uDireita*p.x+uCima*p.y); }
float ruido(vec3 p){ return texture(uRuido,p).r; }
// quanto da lâmpada k chega ao ponto P: a reta entre os dois cruza a parede em q
float chega(vec3 P, int k){
  vec3 L=uLamp[k]; float d=-L.z, t=d/(d+P.z); vec2 q=L.xy+(P.xy-L.xy)*t;
  float m=mascara(q,log2(max(1.,uDisco*P.z/(d+P.z)*uNome.w)));
  // o obturador: a vermelha abre da esquerda para a direita, a verde ao contrário e a azul de cima para baixo
  vec2 n=vec2(q.x/uNome.x,(uNome.z-q.y)/uNome.y)*.5+.5; float s=k==0?n.x:k==1?1.-n.x:n.y;
  return m*(1.-smoothstep(uObt[k]*1.25-.25,uObt[k]*1.25,s));
}
`;

  // A névoa, em resolução menor: a luz somada ao longo de cada raio de visão
  const VOLUME = COMUM + `
uniform int uPassos; out vec4 cor;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float fase(float c){ const float g=.6; return (1.-g*g)/pow(1.+g*g-2.*g*c,1.5)*.0796; } // a névoa espalha mais para a frente
void main(){
  vec3 d=raio(gl_FragCoord.xy), o=uCam; float ini=.05;
  if(d.z<-1e-4) ini=max(ini,(13.-o.z)/d.z);       // a névoa só existe nos 13 à frente da parede
  float fim=ini+40.;
  if(d.z<-1e-4) fim=min(fim,-o.z/d.z);
  if(d.y<-1e-4) fim=min(fim,-o.y/d.y);
  if(fim<=ini){ cor=vec4(0.); return; }
  float j=fract(ign(gl_FragCoord.xy)+uQuadro*.61803398875), N=float(uPassos), tam=fim-ini; vec3 soma=vec3(0.);
  for(int i=0;i<uPassos;i++){
    float a=(float(i)+j)/N, s=ini+tam*a*(.45+.55*a), ds=tam*(.45+1.1*a)/N;
    vec3 P=o+d*s; if(P.z<=.01) continue;
    float n=ruido(P*vec3(.07,.09,.07)+vec3(uT*.006,-uT*.012,uT*.01))*.65+ruido(P*vec3(.21,.27,.21)+vec3(-uT*.02,-uT*.03,uT*.015))*.35;
    float dens=uNevoa*(.35+1.5*smoothstep(.3,.75,n))*mix(1.2,.6,clamp(P.y/7.,0.,1.))*smoothstep(13.,9.,P.z);
    vec3 li;
    for(int k=0;k<3;k++){ if(uPot[k]<=0.){ li[k]=0.; continue; } vec3 v=P-uLamp[k]; float r2=dot(v,v); li[k]=uPot[k]*chega(P,k)*fase(dot(v,-d)/sqrt(r2))*60./(r2+6.); }
    soma+=li*dens*ds*exp((ini-s)*uNevoa*.3);
  }
  cor=vec4(TINTA*soma,1.);
}`;

  // Parede e chão, em resolução cheia, mais a névoa
  const SUPERFICIE = COMUM + `
uniform sampler2D uVol; uniform vec2 uFranja[3];
uniform vec4 uPleno;                              // brilho do nome antes e depois da onda, do acento, e o quanto a lâmpada se nota atrás do nome
uniform float uAlcance, uOnda, uBorda;            // até onde o nome já acendeu; raio da onda que sai do acento; desfoque da borda na saída
uniform vec4 uQuinaX; uniform vec2 uQuinaY;       // os quatro cantos do acento, no mundo
out vec4 cor;
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y); }
// o acento por fórmula, e não pela máscara: a câmera entra por ele, e em qualquer tamanho a borda é exata
float acento(vec2 p, float px){
  float v=clamp((uQuinaY.x-p.y)/(uQuinaY.x-uQuinaY.y),0.,1.), e=mix(uQuinaX.x,uQuinaX.w,v), d=mix(uQuinaX.y,uQuinaX.z,v), b=max(px,uBorda);
  vec4 q=vec4(p.x-e,d-p.x,uQuinaY.x-p.y,p.y-uQuinaY.y); return smoothstep(-b,b,min(min(q.x,q.y),min(q.z,q.w)));
}
vec3 parede(vec3 o, vec3 d, float s){
  vec3 P=o+d*s, c=vec3(0.); float px=s/(uFoco*uRes.y*.5), lod=max(0.,log2(px*uNome.w));
  vec2 centro=vec2(dot(uQuinaX,vec4(.25)),dot(uQuinaY,vec2(.5)));
  float brilho=mix(uPleno.x,uPleno.y,1.-smoothstep(uOnda-1.6,uOnda,distance(P.xy,centro)));
  // de frente, a luz enche o recorte; antes do fim, cada cor ainda está um pouco fora do lugar
  if(uPleno.x+uPleno.y+uPleno.z>0.) for(int k=0;k<3;k++){
    // w: distância até o ponto da parede atrás do qual a câmera vê a lâmpada. O nome acende a partir dali e, em repouso, é ali que
    // ele é mais claro: é um recorte com uma lâmpada atrás, não uma letra pintada
    vec2 w=P.xy-(o.xy+(uLamp[k].xy-o.xy)*o.z/(o.z-uLamp[k].z)), a=w/uAlcance, f=P.xy+uFranja[k];
    c[k]=brilho*exp(-dot(a,a))*mix(1.,.45+.75*exp(-dot(w,w)/15.),uPleno.w)*smoothstep(.04,.96,recorte(f,lod).x)+uPleno.z*acento(f,px);
  }
  return c;
}
void main(){
  vec3 d=raio(gl_FragCoord.xy), o=uCam, c=vec3(0.);
  float sp=d.z<-1e-4?-o.z/d.z:1e9, sc=d.y<-1e-4?-o.y/d.y:1e9;
  if(sp<sc&&sp<1e8) c=parede(o,d,sp);
  else if(sc<1e8){
    vec3 P=o+d*sc, li;
    // de raspão, um ponto da tela cobre um pedaço comprido do chão: quatro amostras ao longo dele, e a borda da letra não serrilha
    float pe=sc*sc/(max(.1,o.y)*uFoco*uRes.y*.5); int n=pe>.012?4:1; vec3 passo=normalize(vec3(d.x,0.,d.z))*pe/float(n);
    for(int k=0;k<3;k++){
      if(uPot[k]<=0.){ li[k]=0.; continue; }
      vec3 v=P-uLamp[k]; float r2=dot(v,v), r1=sqrt(r2), m=0.; for(int i=0;i<n;i++) m+=chega(P+passo*(float(i)-float(n-1)*.5),k);
      li[k]=uPot[k]*m/float(n)*(uLamp[k].y/r1*.8+1.5*pow(max(0.,dot(reflect(v/r1,vec3(0.,1.,0.)),-d)),7.))*46./(r2+6.);
    }
    float g=vn(P.xz*.8+3.), g2=vn(P.xz*mat2(.8,.6,-.6,.8)*4.3), g3=vn(P.xz*mat2(.28,.96,-.96,.28)*19.)*smoothstep(16.,4.,sc);
    c=li*(.17+.2*g)*(.6+.45*g2+.4*g3);                 // cimento queimado: manchas largas, desgaste e grão
    float devolve=max(uPleno.x,uPleno.y*step(.1,uOnda));
    if(devolve>0.){ // o piso devolve um pouco do nome
      vec3 r=reflect(d,vec3(0.,1.,0.)); r.x+=(g2-.5)*.006; if(r.z<0.){ float s=-P.z/r.z; vec3 Q=P+r*s; c+=devolve*.05*min(1.,mascara(Q.xy,log2(max(1.,s*.06*uNome.w))))*exp(-P.z*.12); }
    }
    c*=smoothstep(26.,9.,P.z);
  }
  vec2 uv=gl_FragCoord.xy/uRes, e=1./vec2(textureSize(uVol,0));
  vec3 v=texture(uVol,uv).rgb*.36+.16*(texture(uVol,uv+e*vec2(1.2,.4)).rgb+texture(uVol,uv+e*vec2(-1.2,-.4)).rgb+texture(uVol,uv+e*vec2(-.4,1.2)).rgb+texture(uVol,uv+e*vec2(.4,-1.2)).rgb);
  cor=vec4(TINTA*c+v,1.);
}`;

  // Poeira: cada grão só acende dentro de um feixe, na cor da lâmpada que o alcança
  const POEIRA_V = COMUM + `
uniform float uPlano, uGrao; out vec3 vCor; out float vMole;
float h(float n){ return fract(sin(n*127.1+11.7)*43758.5453); }
void main(){
  float i=float(gl_VertexID); vec3 s=vec3(h(i),h(i+.37),h(i+.71)), caixa=vec3(16.,7.,12.), c0=vec3(-8.,0.,.3);
  vec3 P=s*caixa+vec3(.25*sin(uT*.21+i),uT*(.05+.09*s.x)*(s.y>.5?1.:-1.),.25*cos(uT*.17+i*1.7)); P=c0+mod(P,caixa);
  vec3 v=P-uCam, q=vec3(dot(v,uDireita),dot(v,uCima),dot(v,uFrente));
  gl_Position=q.z<.25?vec4(2.,2.,2.,1.):vec4(q.x*uFoco*uRes.y/uRes.x,q.y*uFoco,q.z-.1,q.z);
  vec3 li; for(int k=0;k<3;k++){ vec3 w=P-uLamp[k]; float r2=dot(w,w), cs=dot(w,-v)/sqrt(r2*dot(v,v)); li[k]=uPot[k]*chega(P,k)*(.25+2.2*pow(max(0.,cs),6.))*60./(r2+6.); }
  float foco=abs(q.z-uPlano)/q.z, px=min(uRes.x,uRes.y)*.001*(1.+foco*2.2)*(1.+.8*h(i+.13))*clamp(6./q.z,.6,3.);
  gl_PointSize=max(1.,px*2.); vMole=clamp(foco,0.,1.); vCor=TINTA*li*min(1.,1./(px*px))*uGrao*(.14+4.6*pow(h(i+.53),7.));
}`;
  const POEIRA_F = `#version 300 es
precision highp float; in vec3 vCor; in float vMole; out vec4 cor;
void main(){ float r=length(gl_PointCoord*2.-1.); cor=vec4(vCor*smoothstep(1.,.55,r)*mix(1.,.6+.5*smoothstep(.3,.9,r),vMole),0.); }`;

  // Halação: a luz forte se espalha dentro do filme
  const DESCE = `#version 300 es
precision highp float; uniform sampler2D uA; uniform float uTeto; out vec4 cor;
void main(){ vec2 e=1./vec2(textureSize(uA,0)), uv=gl_FragCoord.xy*2.*e; vec3 c=vec3(0.);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) c+=min(texture(uA,uv+vec2(x,y)*e*1.5).rgb,vec3(uTeto))*float((2-abs(x))*(2-abs(y))); cor=vec4(c/16.,1.); }`;
  const SOBE = `#version 300 es
precision highp float; uniform sampler2D uA,uB; out vec4 cor;
void main(){ vec2 e=1./vec2(textureSize(uA,0)), uv=gl_FragCoord.xy/vec2(textureSize(uB,0)); vec3 c=vec3(0.);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) c+=texture(uA,uv+vec2(x,y)*e).rgb*float((2-abs(x))*(2-abs(y))); cor=vec4(mix(texture(uB,uv).rgb,c/16.,.74),1.); }`;
  // Revelação: exposição, curva de filme, vinheta e grão. Na saída, uClarao é a luz que toma o quadro. Ela chega branca, amarela pelas
  // bordas enquanto espera a home (uEspera) e depois esfria como um filamento (uApaga): de fora para dentro, o azul primeiro e o
  // vermelho por último. O alfa cai junto, e a home aparece de dentro da luz
  const REVELA = `#version 300 es
precision highp float; uniform sampler2D uA,uB; uniform vec2 uRes; uniform float uExp,uHalo,uQuadro,uClarao,uEspera,uApaga; out vec4 cor;
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec2 uv=gl_FragCoord.xy/uRes, p=uv-.5; float r=length(p)*1.4142;
  vec3 c=vec3(0.);
  if(uClarao<1.){
    c=texture(uA,uv).rgb+texture(uB,uv).rgb*uHalo; c*=1.-.5*smoothstep(.25,.95,length(p*vec2(uRes.x/uRes.y*.75,1.05)));
    c*=uExp*(1.+30.*uClarao*uClarao); c=clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.); c=pow(c,vec3(1./2.2));
  }
  c=mix(c,mix(vec3(1.,.985,.95),vec3(.86,.70,.44),smoothstep(.05,1.,uEspera*(.25+r))),smoothstep(.55,1.,uClarao)); // o quadro estoura pela exposição; a cor chapada só entra no fim
  vec3 resto=1.-smoothstep(vec3(.12,.04,0.),vec3(1.,.8,.62),vec3(clamp(uApaga*1.6-.6*(1.-r),0.,1.)));
  vec2 g=floor(gl_FragCoord.xy); float n=h(g+fract(uQuadro*.731)*917.)+h(g*1.7+fract(uQuadro*.317)*533.)-1.; // triangular: também desfaz as faixas do quase preto
  float a=max(resto.r,max(resto.g,resto.b)); cor=vec4(clamp((c+n*.026*(1.-.65*dot(c,vec3(.333))))*resto,0.,a),a); }`;

  // ------------------------------------------------------------------------------------------------------------------- a cena
  function criarCena(gl, masc, meiaLargura) {
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('sem alvo de ponto flutuante');
    const compilar = (tipo, fonte) => { const s = gl.createShader(tipo); gl.shaderSource(s, fonte); gl.compileShader(s); return s; };
    const programas = [[VERT, VOLUME], [VERT, SUPERFICIE], [POEIRA_V, POEIRA_F], [VERT, DESCE], [VERT, SOBE], [VERT, REVELA]].map(([v, f]) => {
      const p = gl.createProgram(), s = [compilar(gl.VERTEX_SHADER, v), compilar(gl.FRAGMENT_SHADER, f)];
      s.forEach((x) => gl.attachShader(p, x)); gl.linkProgram(p); return { p, s };
    });
    // os seis são pedidos juntos, e só depois conferidos: assim o navegador compila em paralelo
    for (const x of programas) {
      if (!gl.getProgramParameter(x.p, gl.LINK_STATUS)) throw new Error(x.s.map((s) => gl.getShaderInfoLog(s)).join(' ') || gl.getProgramInfoLog(x.p));
      x.u = {};
      for (let i = gl.getProgramParameter(x.p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const n = gl.getActiveUniform(x.p, i).name; x.u[n] = gl.getUniformLocation(x.p, n); }
    }
    const [volume, superficie, poeira, desce, sobe, revela] = programas;
    gl.bindVertexArray(gl.createVertexArray());

    const param = (alvo, o) => { for (const k in o) gl.texParameteri(alvo, gl[k], gl[o[k]]); };
    const tMasc = gl.createTexture(), nome = {};
    function trocar(imagem, meia) {
      masc = imagem; nome.mx = meia; nome.my = (meia * masc.height) / masc.width; nome.cy = 1.35 + nome.my;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tMasc); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, masc); gl.generateMipmap(gl.TEXTURE_2D);
    }
    trocar(masc, meiaLargura);
    param(gl.TEXTURE_2D, { TEXTURE_MIN_FILTER: 'LINEAR_MIPMAP_LINEAR', TEXTURE_WRAP_S: 'CLAMP_TO_EDGE', TEXTURE_WRAP_T: 'CLAMP_TO_EDGE' });

    // ruído 3D que se repete nas bordas, em três oitavas
    const M = 32, dados = new Uint8Array(M * M * M); let semente = 7;
    const sorte = () => (semente = (Math.imul(semente, 1664525) + 1013904223) >>> 0) / 4294967296;
    const grade = (n) => {
      const g = Float32Array.from({ length: n * n * n }, sorte), v = (a, b, c) => g[(c % n) * n * n + (b % n) * n + (a % n)], f = (x) => x * x * (3 - 2 * x), m = (p, q, t) => p + (q - p) * t;
      return (x, y, z) => { x *= n / M; y *= n / M; z *= n / M; const i = x | 0, j = y | 0, k = z | 0, a = f(x - i), b = f(y - j), c = f(z - k); return m(m(m(v(i, j, k), v(i + 1, j, k), a), m(v(i, j + 1, k), v(i + 1, j + 1, k), a), b), m(m(v(i, j, k + 1), v(i + 1, j, k + 1), a), m(v(i, j + 1, k + 1), v(i + 1, j + 1, k + 1), a), b), c); };
    };
    const o1 = grade(4), o2 = grade(8), o3 = grade(16);
    for (let z = 0, i = 0; z < M; z++) for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) dados[i++] = 255 * (o1(x, y, z) * 0.55 + o2(x, y, z) * 0.3 + o3(x, y, z) * 0.15);
    const tRuido = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, tRuido); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, M, M, M, 0, gl.RED, gl.UNSIGNED_BYTE, dados); param(gl.TEXTURE_3D, { TEXTURE_MIN_FILTER: 'LINEAR', TEXTURE_MAG_FILTER: 'LINEAR' });

    let W = 0, H = 0, tVol, tCheio, menores = [], maiores = [], q = 0, limpo = true;
    const soltar = (a) => { if (a) { gl.deleteTexture(a.t); gl.deleteFramebuffer(a.f); } };
    const alvo = (w, h) => {
      const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      param(gl.TEXTURE_2D, { TEXTURE_MIN_FILTER: 'LINEAR', TEXTURE_MAG_FILTER: 'LINEAR', TEXTURE_WRAP_S: 'CLAMP_TO_EDGE', TEXTURE_WRAP_T: 'CLAMP_TO_EDGE' });
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h };
    };
    function tamanho(w, h, vw, vh) {
      [tVol, tCheio, ...menores, ...maiores].forEach(soltar); W = w; H = h; limpo = true;
      tVol = alvo(vw, vh); tCheio = alvo(w, h); menores = [];
      for (let a = w >> 1, b = h >> 1; menores.length < 6 && Math.min(a, b) > 4; a >>= 1, b >>= 1) menores.push(alvo(a, b));
      maiores = menores.slice(0, -1).map((x) => alvo(x.w, x.h));
    }
    const usar = (x, dst) => { gl.useProgram(x.p); gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.f : null); gl.viewport(0, 0, dst ? dst.w : W, dst ? dst.h : H); };
    const textura = (x, n, un, t, alvoT) => { gl.activeTexture(gl.TEXTURE0 + un); gl.bindTexture(alvoT || gl.TEXTURE_2D, t); gl.uniform1i(x.u[n], un); };
    const triangulo = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
    const comum = (x, e, w, h) => {
      const u = x.u; gl.uniform2f(u.uRes, w, h); gl.uniform1f(u.uT, e.t + 3); gl.uniform1f(u.uQuadro, q % 1024);
      gl.uniform3fv(u.uCam, e.cam); gl.uniform3fv(u.uFrente, e.frente); gl.uniform3fv(u.uDireita, e.direita); gl.uniform3fv(u.uCima, e.cima); gl.uniform1f(u.uFoco, 1 / Math.tan((e.fov * Math.PI) / 360));
      gl.uniform4f(u.uNome, nome.mx, nome.my, nome.cy, masc.width / (2 * nome.mx)); gl.uniform1f(u.uAcento, e.acento); gl.uniform4fv(u.uAvanco, e.avanco);
      gl.uniform3fv(u['uLamp[0]'], e.lamp); gl.uniform3fv(u.uPot, e.pot); gl.uniform3fv(u.uObt, e.obt); gl.uniform1f(u.uNevoa, e.nevoa); gl.uniform1f(u.uDisco, 0.05);
      textura(x, 'uMasc', 0, tMasc); textura(x, 'uRuido', 1, tRuido, gl.TEXTURE_3D);
    };
    function desenhar(e, passos, graos) {
      q++;
      const revelar = (halo) => {
        const u = revela.u; usar(revela, null); textura(revela, 'uA', 0, tCheio.t); textura(revela, 'uB', 1, halo.t); gl.uniform2f(u.uRes, W, H); gl.uniform1f(u.uExp, 1.6); gl.uniform1f(u.uHalo, e.halo);
        gl.uniform1f(u.uQuadro, q % 97); gl.uniform1f(u.uClarao, e.clarao); gl.uniform1f(u.uEspera, e.espera); gl.uniform1f(u.uApaga, e.apaga); triangulo();
      };
      if (e.clarao >= 1) return revelar(maiores[0] || tCheio); // a luz cobre tudo: a cena por baixo nem é desenhada
      const luz = Math.max(...e.pot) > 0.001;
      gl.disable(gl.BLEND); usar(volume, tVol);
      if (luz) {
        comum(volume, e, tVol.w, tVol.h); gl.uniform1i(volume.u.uPassos, passos);
        if (!limpo) { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, 0.5); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); } // metade do quadro anterior: menos chuvisco, e um rastro de película
        triangulo(); gl.disable(gl.BLEND); limpo = false;
      } else { gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); limpo = true; }
      usar(superficie, tCheio); comum(superficie, e, W, H); const s = superficie.u;
      gl.uniform4fv(s.uPleno, e.pleno); gl.uniform1f(s.uAlcance, e.alcance); gl.uniform1f(s.uOnda, e.onda); gl.uniform1f(s.uBorda, e.borda); gl.uniform4fv(s.uQuinaX, e.quina.x); gl.uniform2fv(s.uQuinaY, e.quina.y); gl.uniform2fv(s['uFranja[0]'], e.franja); textura(superficie, 'uVol', 2, tVol.t); triangulo();
      if (luz && graos) { usar(poeira, tCheio); comum(poeira, e, W, H); gl.uniform1f(poeira.u.uPlano, e.plano); gl.uniform1f(poeira.u.uGrao, e.grao); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.POINTS, 0, graos); gl.disable(gl.BLEND); }
      let a = tCheio;
      menores.forEach((b, i) => { usar(desce, b); textura(desce, 'uA', 0, a.t); gl.uniform1f(desce.u.uTeto, i ? 1e4 : 6); triangulo(); a = b; });
      for (let i = maiores.length - 1; i >= 0; i--) { usar(sobe, maiores[i]); textura(sobe, 'uA', 0, a.t); textura(sobe, 'uB', 1, menores[i].t); triangulo(); a = maiores[i]; }
      revelar(a);
    }
    return { nome, trocar, tamanho, desenhar, corte: () => { limpo = true; } };
  }

  // ----------------------------------------------------------------------------------------------------------------- o roteiro
  // Os tempos, em segundos, contados do primeiro quadro. "folego": as três lâmpadas baixam até quase apagar. "quase": o nome acende,
  // a 65%, com as cores fora de lugar e sem o acento, e tudo para. "fecha": as cores se juntam no branco, e a luz recua até quase nada.
  // "acento": ele abre sozinho, no escuro, e a luz sai dele e corre pelas letras. "trava": ela chega à última, e o branco passa de 100%
  // por um instante, uma vez só. "enter": o botão.
  const TEMPOS = { vermelha: 0.45, verde: 1.6, azul: 2.7, folego: 5.0, quase: 5.9, fecha: 6.25, acento: 6.75, trava: 7.3, enter: 8.2 };
  // Depois do ENTRAR a cena desacelera e para, e a placa descansa: o último quadro fica na tela
  const SOSSEGA = [6, 14];
  // Ao apertar ENTRAR: o mergulho no acento, e depois o tempo que a lâmpada leva para esfriar sobre a home
  // (com o botão apertado e ainda não solto, a câmera só se inclina, até SEGURA; CLARO é quando a home já pode ser montada por baixo)
  const SAIDA = 0.72, ESFRIA = 0.85, SEGURA = 0.17, CLARO = 0.28;

  // acento: os quatro cantos, em fração da máscara, medidos por tools/gerar-abertura.mjs
  // lampada: onde as três se encontram; poente: x e y dela em repouso; desvio: de quanto cada uma parte; resto: quanto disso volta no fim
  const FORMATOS = {
    // tela deitada: duas linhas; a câmera vem do chão, pela direita
    larga: {
      meiaLargura: 5, fracL: 0.76, fracA: 0.47, sobe: 0.06, acento: { x: [0.7387, 0.7611, 0.7435, 0.7281], y: [0.4809, 0.5496] }, potencia: 2.2, plano: 7,
      lampada: [0, 7.2, -6.5], poente: [2.5, 2.5], resto: 0.034, desvio: [[-7, -1.8, 1.5], [6.6, -0.6, 1], [0.6, 5, -0.8]],
      // tempo, alvo x y z, giro e altura em graus, largura vista no alvo, campo de visão, inclinação
      camera: [[0, -1.5, 0.1, 1.3, 50, 9, 6.6, 60, -4], [1.6, -1.1, 0.1, 1.9, 44, 10, 8.2, 56, -3], [3.2, -0.4, 0.15, 2.9, 27, 19, 12, 50, -1], [4.7, 0, 0.9, 2.4, 7, 19, 14.5, 42, 0]],
    },
    // celular em pé: três linhas da mesma largura, como um cartaz; a câmera vem de cima do chão, quase de frente
    alta: {
      meiaLargura: 3.3, fracL: 0.86, fracA: 0.5, sobe: 0.05, acento: { x: [0.4982, 0.5358, 0.5049, 0.4775], y: [0.6058, 0.6599] }, potencia: 2.2, plano: 7,
      lampada: [0, 8.6, -6.5], poente: [-0.05, 2.8], resto: 0.03, desvio: [[-5, -2.2, 1.5], [4.8, -0.6, 1], [0.4, 5, -0.8]],
      camera: [[0, -0.9, 0.1, 1.5, 34, 12, 4.4, 66, -4], [1.6, -0.7, 0.1, 2.1, 28, 14, 5.2, 62, -3], [3.2, -0.2, 0.15, 3.0, 17, 24, 6.2, 56, -1], [4.7, 0, 1.2, 2.4, 5, 20, 7.6, 46, 0]],
    },
  };

  const limita = (x) => Math.max(0, Math.min(1, x));
  const s3 = (a, b, x) => { x = limita((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const s5 = (a, b, x) => { x = limita((x - a) / (b - a)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const mistura = (a, b, k) => a + (b - a) * k;
  // curva suave por pontos com tempos desiguais (Hermite, tangentes por diferença); para nas pontas
  function trilho(p, t) {
    const n = p.length; if (t <= p[0][0]) return p[0].slice(1); if (t >= p[n - 1][0]) return p[n - 1].slice(1);
    let i = 0; while (t > p[i + 1][0]) i++;
    const h = p[i + 1][0] - p[i][0], u = (t - p[i][0]) / h, u2 = u * u, u3 = u2 * u;
    const tg = (j, d) => (j === 0 ? (p[1][d] - p[0][d]) / (p[1][0] - p[0][0]) : j === n - 1 ? 0 : (p[j + 1][d] - p[j - 1][d]) / (p[j + 1][0] - p[j - 1][0]));
    return p[i].slice(1).map((_, k) => { const d = k + 1; return (2 * u3 - 3 * u2 + 1) * p[i][d] + (u3 - 2 * u2 + u) * h * tg(i, d) + (3 * u2 - 2 * u3) * p[i + 1][d] + (u3 - u2) * h * tg(i + 1, d); });
  }

  // some devagar a partir de t0: 0 antes, 1 no instante, e daí para baixo
  const cai = (t0, meia, t) => (t < t0 ? 0 : Math.exp((t0 - t) / meia));
  // o relógio do que se mexe em repouso (névoa, poeira, a lâmpada que respira): perto do fim ele freia até parar
  function vivo(t) {
    const a = TEMPOS.enter + SOSSEGA[0], b = TEMPOS.enter + SOSSEGA[1]; if (t <= a) return t;
    const u = Math.min(1, (t - a) / (b - a)); return a + (b - a) * (u - u * u * u + (u * u * u * u) / 2);
  }

  // O estado da cena no tempo t; s é o tempo desde o aperto do ENTRAR (menor que zero antes dele)
  function roteiro(t, s, apaga, f, nome, aspecto) {
    const T = TEMPOS, tinta = 0.953; // a tinta do nome ocupa 95,3% da largura da máscara
    const largF = Math.max((nome.mx * 2 * tinta) / f.fracL, ((nome.my * 2 * 0.92) / f.fracA) * aspecto);
    const yF = nome.cy - (f.sobe * largF) / aspecto;
    const quina = { x: f.acento.x.map((v) => (v - 0.5) * 2 * nome.mx), y: f.acento.y.map((v) => nome.cy - (v - 0.5) * 2 * nome.my) };
    // a câmera gira em torno do alvo; a distância sai da largura vista e do campo: fechar o campo sem mudar a largura afasta a
    // câmera e achata a perspectiva, e a espessura das letras some no mesmo instante em que as cores se juntam. Ela chega ao "quase"
    // já parada, espera ali, e o golpe da trava a empurra o último palmo
    let [ax, ay, az, giro, altura, larg, fov, rol] = trilho([...f.camera, [T.quase, 0, yF, 0, 0, 7, largF * 1.045, 13, 0]], t);
    const empurra = 1 - cai(T.trava, 0.6, t); if (t >= T.trava) { larg = largF * (1.045 - 0.045 * empurra); altura = 7 - empurra; }
    let clarao = 0, abre = 0;
    if (s >= 0) { // o mergulho: a câmera entra pelo acento, a última letra a acender
      const u = limita(s / SAIDA), a = s5(0, 0.55, u);
      ax = mistura(ax, quina.x.reduce((p, x) => p + x / 4, 0), a); ay = mistura(ay, (quina.y[0] + quina.y[1]) / 2, a);
      larg *= Math.exp(-6.2 * u * u * (0.35 + 0.65 * u)); fov = mistura(fov, 58, s3(0, 0.8, u)); rol += 9 * s3(0.1, 1, u);
      clarao = s3(0.68, 0.98, u); abre = s3(0, 0.6, u);
    }
    const rad = Math.PI / 180, g = giro * rad, h = altura * rad, r0 = rol * rad, dist = larg / aspecto / (2 * Math.tan((fov * rad) / 2));
    const tras = [Math.sin(g) * Math.cos(h), Math.sin(h), Math.cos(g) * Math.cos(h)], frente = tras.map((x) => -x), cam = [ax + tras[0] * dist, Math.max(0.12, ay + tras[1] * dist), az + tras[2] * dist];
    const d0 = [Math.cos(g), 0, -Math.sin(g)], c0 = [d0[1] * frente[2] - d0[2] * frente[1], d0[2] * frente[0] - d0[0] * frente[2], d0[0] * frente[1] - d0[1] * frente[0]];
    const direita = d0.map((x, i) => x * Math.cos(r0) + c0[i] * Math.sin(r0)), cima = c0.map((x, i) => x * Math.cos(r0) - d0[i] * Math.sin(r0));

    // as lâmpadas: longe uma da outra, depois quase juntas, e no "fecha" no mesmo ponto. Em repouso elas voltam a se separar por um
    // fio: na parede não se nota, porque ali a luz vem de frente, mas o chão e os feixes guardam as sete cores nas bordas
    const v = vivo(t), quase = 0.05, junta = s5(T.fecha, T.fecha + 0.28, t), resto = f.resto * s5(T.trava + 0.3, T.trava + 1.7, t);
    const k = mistura(1, quase, s5(1.8, T.quase - 0.2, t)) * (1 - junta) + resto + abre * 0.05;
    // depois da trava a lâmpada desce até ficar atrás do acento, de onde a luz saiu e por onde a câmera vai entrar, e os feixes varrem
    // a névoa para cima; em repouso, ela só respira
    const desce = s5(T.trava - 0.1, T.trava + 2.2, t), L = [mistura(f.lampada[0], f.poente[0], desce) + 0.1 * desce * Math.sin((v - T.trava) * 0.35), mistura(f.lampada[1], f.poente[1], desce), f.lampada[2]];
    const lamp = []; f.desvio.forEach((d, i) => d.forEach((x, j) => lamp.push(L[j] + x * k * (1 + 0.05 * Math.sin(v * 0.7 + i * 2 + j)))));
    const acende = [T.vermelha, T.verde, T.azul], obt = acende.map((t0, i) => s3(t0, t0 + (i ? 0.4 : 0.7), t));

    // a exposição. No "folego" quase apaga; no "quase" volta a um quinto; depois que as cores fecham, recua; a onda acende tudo, e na trava estoura e assenta
    const estouro = s3(T.trava - 0.28, T.trava - 0.22, t), golpe = t < T.trava ? s3(T.trava - 0.07, T.trava, t) : cai(T.trava, 0.18, t), assenta = 1 - Math.pow(1 - s3(T.trava + 0.1, T.trava + 2, t), 2);
    const recua = s3(T.fecha + 0.26, T.fecha + 0.46, t), escuro = 1 - 0.97 * s3(T.folego, T.folego + 0.6, t) + 0.17 * s3(T.quase - 0.2, T.quase + 0.1, t) - 0.165 * recua;
    const nivel = escuro + estouro * (2.9 - 2.67 * assenta) + 3.2 * golpe;
    // cada lâmpada bate forte e assenta; quando a próxima bate, as que já estavam acesas cedem a vez por um instante. O verde pesa mais
    // no olho e o azul menos: enquanto estão separados, a potência compensa
    const pesa = [1, 0.85, 1.9], junto = s3(3.6, T.folego, t);
    const pot = acende.map((t0, i) => (t < t0 ? 0 : f.potencia * nivel * (1 + 1.1 * cai(t0 + 0.1, 0.4, t)) * mistura(pesa[i], 1, junto) * acende.reduce((p, t1, j) => p * (j > i ? 1 - 0.45 * s3(t1 + 0.06, t1 + 0.26, t) * (1 - s3(t1 + 0.4, t1 + 1.2, t)) : 1), 1)));

    // o nome, visto de frente: antes da onda, depois dela, e o acento
    const nasce = s3(T.quase - 0.28, T.quase + 0.06, t), segura = 1 - 0.85 * abre;
    const pleno = [0.17 * nasce * (1 + 0.8 * junta) * (1 - 0.965 * recua) * segura, (2.4 - 0.75 * assenta + 6 * golpe) * segura, t < T.acento ? 0 : s3(T.acento, T.acento + 0.05, t) * (2.4 + 3 * cai(T.acento, 0.12, t) - 0.4 * assenta) * segura, assenta * (1 - abre)];
    const abertoEm = s3(T.quase - 0.3, T.quase + 0.25, t), alcance = abertoEm >= 1 ? 1e3 : 0.9 + 3.6 * abertoEm + 60 * Math.pow(abertoEm, 5);
    // a onda sai do acento e acelera até a última letra; nas letras, na névoa e no chão, o que ela ainda não alcançou continua no escuro
    const onda = t < T.trava - 0.28 ? -1 : 3.2 * nome.mx * Math.pow(limita((t - T.trava + 0.28) / 0.44), 1.5);
    const fr = (0.085 + 0.2 * (1 - s5(T.quase - 0.4, T.quase + 0.15, t))) * (nome.mx / 5) * (1 - junta) + abre * 0.045;
    const franja = [fr, 0.25 * fr, -0.9 * fr, 0.2 * fr, 0.05 * fr, -0.9 * fr];
    // na névoa e no chão, o acento sozinho precisa riscar o próprio feixe com as lâmpadas quase apagadas
    const sozinho = s3(T.acento, T.acento + 0.05, t) * (1 - s3(T.trava - 0.16, T.trava, t)), acento = t < T.acento ? 0 : s3(T.acento, T.acento + 0.05, t) * Math.max(1, (3 * sozinho) / nivel);
    const avanco = [quina.x.reduce((p, x) => p + x / 4, 0), (quina.y[0] + quina.y[1]) / 2, onda, t < T.trava - 0.28 || t > T.trava + 0.16 ? 1 : escuro / nivel];
    const espera = s > SAIDA ? 1 - Math.exp((SAIDA - s) / 0.4) : 0;
    return {
      t: v, cam, frente, direita, cima, avanco, fov, lamp, obt, pot, pleno, alcance, onda, borda: 0.03 * s3(0.3, 0.7, abre), quina, franja, clarao, espera, apaga, nevoa: 0.14, plano: mistura(f.plano, dist, s3(4.7, T.quase, t)),
      grao: 3.2 - 1.7 * s3(T.quase - 1, T.quase, t), halo: 0.1 + 0.16 * golpe + 0.14 * sozinho - 0.055 * assenta + 0.3 * abre, acento,
    };
  }

  raiz.Abertura = { criarCena, roteiro, TEMPOS, SAIDA, ESFRIA, FORMATOS };
  if (typeof WorkerGlobalScope === 'undefined') return; // numa página, só o kit de quadros usa este arquivo

  // ----------------------------------------------------------------------------------------------------------------- o worker
  // Recebe do script do head: comecar. De local-abertura.js: valendo, tamanho, oculta, pular, sair, abrir, rever.
  // Devolve: inicio, trava, enter, claro, cheio, fim, caiu, e as respostas saltou, reviu e saiu, que dão ao som a hora certa.
  // Cada nível de qualidade tem um teto de pixels para o quadro e outro para a névoa, que é o que pesa.
  const NIVEIS = [
    { quadro: 3.0e6, nevoa: 3.6e5, passos: 44, graos: 1500 }, { quadro: 2.1e6, nevoa: 2.4e5, passos: 36, graos: 1100 }, { quadro: 1.3e6, nevoa: 1.6e5, passos: 30, graos: 800 },
    { quadro: 8e5, nevoa: 1e5, passos: 24, graos: 500 }, { quadro: 4.5e5, nevoa: 6e4, passos: 18, graos: 300 },
  ];
  const ALVO_MS = 12, TETO_MS = 40; // por quadro: até onde o nível serve; acima do teto, nem o menor serve e a versão em CSS assume
  const SALTO = TEMPOS.acento - 0.08; // quem pula cai no escuro, um instante antes de o acento abrir
  const REPOUSO = TEMPOS.enter + SOSSEGA[1]; // daqui em diante nada se mexe, e o laço para
  const avisar = (tipo, mais) => raiz.postMessage(Object.assign({ tipo, quando: performance.timeOrigin + performance.now() }, mais));
  let tela, gl, cena, formato, nivel = 0, largura = 0, altura = 0;
  let t = 0, s = -1, sentido = 1, firme = false, apaga = -1, ate = 0; // ate: até onde a lâmpada pode esfriar; 0, ainda não pode
  let pronta = false, valendo = false, oculta = false, rodando = false, acabou = false, ultimo = 0, feitos = {}, vigia = 0;
  const medidas = { nivel: 0, prova: [], custos: [], intervalos: [], saida: [] };

  const qual = () => (largura / altura < 0.8 ? 'alta' : 'larga');
  async function mascaraDe(nome) { const r = await fetch('/assets/img/site/abertura-' + nome + '.webp', { priority: 'high' }); if (!r.ok) throw new Error('máscara ' + r.status); return createImageBitmap(await r.blob()); }
  function ajustar() {
    const n = NIVEIS[nivel], px = largura * altura, k = Math.min(1, Math.sqrt(n.quadro / px)), v = Math.min(0.5, Math.sqrt(n.nevoa / px));
    tela.width = Math.max(1, Math.round(largura * k)); tela.height = Math.max(1, Math.round(altura * k));
    cena.tamanho(tela.width, tela.height, Math.max(1, Math.ceil(largura * v)), Math.max(1, Math.ceil(altura * v))); medidas.nivel = nivel;
  }
  const pintar = (a, b, c) => cena.desenhar(roteiro(a, b, c, formato, cena.nome, largura / altura), NIVEIS[nivel].passos, NIVEIS[nivel].graos);
  const agoraMesmo = () => pintar(t, s, Math.min(1, Math.max(0, apaga)));
  // Quanto custa um quadro: ler um pixel obriga a placa a terminar
  function custo(desenha) { const px = new Uint8Array(4), a = performance.now(); desenha(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - a; }
  // Antes de começar, com a tela ainda preta: desenha um quadro pesado e desce de nível até caber
  function provar() {
    const pesado = () => pintar(3.4, -1, 0);
    try {
      for (;;) {
        ajustar(); custo(pesado); // o primeiro só acorda a placa
        const ms = Math.min(custo(pesado), custo(pesado), custo(pesado)); medidas.prova.push([nivel, +ms.toFixed(1)]);
        if (ms <= ALVO_MS) break;
        if (nivel === NIVEIS.length - 1) { if (ms > TETO_MS) throw new Error('lenta: ' + ms.toFixed(0) + ' ms por quadro'); break; }
        nivel = Math.min(NIVEIS.length - 1, nivel + (ms > ALVO_MS * 2.6 ? 2 : 1));
      }
    } finally { cena.corte(); pintar(0, -1, 0); cena.corte(); } // o canvas volta ao preto na mesma tarefa: numa aba de fundo, é este quadro que aparece primeiro
  }
  // Se os quadros passam a atrasar, mede o custo de um e só então desce um nível: num navegador que segura tudo a 30 quadros por
  // segundo (economia de energia, tela lenta), a placa está folgada, e descer só estragaria a imagem
  function vigiar() {
    const u = medidas.intervalos; if (u.length - vigia < 45 || s >= 0 || t > TEMPOS.enter + 3 || nivel === NIVEIS.length - 1) return;
    if (u.slice(-45).filter((x) => x > 26).length <= 20) return;
    vigia = u.length; const ms = custo(agoraMesmo); medidas.custos.push([nivel, +ms.toFixed(1)]);
    if (ms > 16) { nivel++; ajustar(); }
  }

  const marcar = (nome) => { if (!feitos[nome]) { feitos[nome] = true; avisar(nome, nome === 'inicio' || nome === 'fim' ? { medidas } : undefined); } };
  function acordar() { if (rodando || acabou || oculta || !pronta || !valendo) return; rodando = true; ultimo = 0; raiz.requestAnimationFrame(quadro); }
  function quadro(agora) {
    if (acabou || oculta || (s < 0 && t >= REPOUSO)) { rodando = false; return; } // o último quadro fica na tela; quem precisar chama acordar
    raiz.requestAnimationFrame(quadro);
    const ms = ultimo ? agora - ultimo : 0;
    if (ms && s < 0 && t > TEMPOS.enter + 3 && ms < 30) return; // em repouso a luz quase não muda: 30 quadros por segundo bastam em qualquer tela
    if (ms && medidas.intervalos.length < 1800) medidas.intervalos.push(Math.round(ms * 10) / 10);
    if (ms && s >= 0) medidas.saida.push(Math.round(ms * 10) / 10);
    const passo = Math.min(0.1, ms / 1000); ultimo = agora; t += passo; // aba escondida não conta: o relógio só anda com a cena à vista
    if (s >= 0) { s += passo * sentido; if (s < 0) { s = -1; sentido = 1; } else if (!firme && s > SEGURA) s = SEGURA; }
    if (s >= SAIDA && ate) apaga = apaga < 0 ? 0 : Math.max(apaga, Math.min(ate, apaga + passo / ESFRIA));
    vigiar(); // antes de pintar, porque mudar o tamanho apaga o canvas
    agoraMesmo();
    marcar('inicio');
    if (t >= TEMPOS.trava) marcar('trava');
    if (t >= TEMPOS.enter) marcar('enter');
    if (s >= CLARO) marcar('claro');
    if (s >= SAIDA) marcar('cheio');
    if (apaga >= 1) { acabou = true; marcar('fim'); }
  }

  const ordens = {
    async comecar(m) {
      tela = m.tela; largura = m.largura; altura = m.altura; nivel = m.nivel || 0;
      let nome = qual(); const pedida = mascaraDe(nome); pedida.catch(() => {});
      const marco = (n) => { (medidas.etapas = medidas.etapas || {})[n] = Math.round(performance.now()); }; marco('chegou');
      gl = tela.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
      if (!gl) throw new Error('sem WebGL2');
      tela.addEventListener('webglcontextlost', () => { if (!acabou) { acabou = true; avisar('caiu', { motivo: 'contexto perdido' }); } });
      let imagem = await pedida; while (qual() !== nome) { nome = qual(); imagem = await mascaraDe(nome); } // a tela girou enquanto a máscara baixava
      marco('mascara'); formato = Object.assign({ nome }, FORMATOS[nome]); cena = criarCena(gl, imagem, formato.meiaLargura); marco('compilou');
      provar(); marco('provou'); pronta = true; acordar();
    },
    async valendo(m) { valendo = true; oculta = !!m.oculta; if (m.largura !== largura || m.altura !== altura) await ordens.tamanho(m); acordar(); },
    async tamanho(m) {
      largura = m.largura; altura = m.altura; if (!cena) return;
      const nome = qual();
      if (nome !== formato.nome) { const imagem = await mascaraDe(nome); if (qual() !== nome) return; formato = Object.assign({ nome }, FORMATOS[nome]); cena.trocar(imagem, formato.meiaLargura); }
      ajustar(); if (feitos.inicio && !acabou) agoraMesmo(); // já, e também com a cena parada: sem isso o canvas ficaria preto
    },
    oculta(m) { oculta = m.sim; acordar(); },
    pular() { if (s < 0 && t < SALTO) { t = SALTO; if (cena) cena.corte(); avisar('saltou', { acento: TEMPOS.acento - SALTO, trava: TEMPOS.trava - SALTO }); } },
    sair(m) {
      if (m.sim) { if (s < 0) s = 0; sentido = 1; firme = m.firme; if (firme) avisar('saiu', { falta: SAIDA - s }); } else if (s >= 0 && !firme) sentido = -1;
      acordar();
    },
    abrir(m) { ate = m.ate || 1; acordar(); },
    rever() { if (s >= 0) return; t = 0; feitos.enter = feitos.trava = false; medidas.intervalos.length = vigia = 0; if (cena) cena.corte(); avisar('reviu'); acordar(); },
    medidas() { avisar('medidas', { medidas }); },
  };
  raiz.onmessage = (e) => { Promise.resolve().then(() => ordens[e.data.tipo](e.data)).catch((erro) => { acabou = true; avisar('caiu', { motivo: String((erro && erro.message) || erro).slice(0, 400) }); }); };
})(self);
