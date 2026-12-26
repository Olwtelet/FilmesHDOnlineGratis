// As gravações de origem dos sons: tools/lib/fontes-som.json diz de onde vem cada uma, de quem é e com que licença.
//   node tools/fontes-som.mjs    confere as que estão em reference/sons/fontes/ e baixa as que faltam. As do Freesound pedem conta: para
//                                essas ele mostra a página, e o arquivo baixado vai para a pasta com o nome escrito ali.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';

const PASTA = path.resolve(import.meta.dirname, '../reference/sons/fontes'), { _, ...FONTES } = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'lib/fontes-som.json'), 'utf8'));
const soma = (b) => crypto.createHash('sha256').update(b).digest('hex'), conferidas = new Set();
/** O caminho de uma gravação, pelo nome dela em fontes-som.json. Se o arquivo não for o de que os sons foram feitos, para */
export function gravacao(nome) {
  const f = FONTES[nome]; if (!f) throw new Error(`gravação desconhecida: ${nome}`);
  const p = path.join(PASTA, f.arquivo); if (!fs.existsSync(p)) throw new Error(`falta ${f.arquivo}: rode node tools/fontes-som.mjs`);
  if (!conferidas.has(nome)) { if (soma(fs.readFileSync(p)) !== f.sha256) throw new Error(`${f.arquivo} não é o arquivo de que os sons foram feitos: rode node tools/fontes-som.mjs`); conferidas.add(nome); }
  return p;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let certas = 0, erros = 0;
  for (const f of Object.values(FONTES)) {
    const p = path.join(PASTA, f.arquivo);
    try {
      if (!fs.existsSync(p)) {
        if (!f.url) { console.log(`falta  ${f.arquivo}\n       baixe em ${f.pagina}`); erros++; continue; }
        const r = await fetch(f.url), b = Buffer.from(await r.arrayBuffer()); if (!r.ok || soma(b) !== f.sha256) throw new Error(`veio diferente do esperado (HTTP ${r.status})`);
        fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, b); console.log(`baixou ${f.arquivo}`);
      } else if (soma(fs.readFileSync(p)) !== f.sha256) throw new Error('não é o arquivo de que os sons foram feitos');
      certas++;
    } catch (e) { console.log(`ERRO   ${f.arquivo}: ${e.message}`); erros++; }
  }
  console.log(`${certas} de ${Object.keys(FONTES).length} gravações prontas`); process.exitCode = erros ? 1 : 0;
}
