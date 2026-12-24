// O MP3 dos geradores de som (tools/gerar-sons.mjs e tools/gerar-trilha.mjs): o codificador do Windows, e a conferência de que ele não
// largou o fim do arquivo, o que às vezes faz com a mesma entrada.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

/** quadros MPEG-1 Layer III do arquivo: conta e soma a duração (1152 amostras por quadro) */
export function quadrosMp3(buf) {
  let i = 0, quadros = 0, taxa = 0;
  if (buf.toString('latin1', 0, 3) === 'ID3') i = 10 + ((buf[6] & 0x7f) << 21 | (buf[7] & 0x7f) << 14 | (buf[8] & 0x7f) << 7 | (buf[9] & 0x7f));
  const KBPS = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], TAXAS = [44100, 48000, 32000];
  while (i + 4 <= buf.length) {
    if (buf[i] !== 0xff || (buf[i + 1] & 0xe0) !== 0xe0) { i++; continue; }
    const kb = KBPS[buf[i + 2] >> 4], tx = TAXAS[(buf[i + 2] >> 2) & 3], pad = (buf[i + 2] >> 1) & 1;
    if (!kb || !tx) { i++; continue; }
    taxa = tx; quadros++;
    i += Math.floor((144000 * kb) / tx) + pad;
  }
  return { quadros, taxa, segundos: taxa ? (quadros * 1152) / taxa : 0 };
}

/** Codifica entrada (WAV, com silêncio de sobra no fim) em saida, e repete até o MP3 ter pelo menos `segundos`. Devolve a conta dos quadros */
export function codificar(entrada, saida, { taxa, kbps, canais, segundos }) {
  let info = { quadros: 0, taxa: 0, segundos: 0 };
  for (let tentativa = 1; tentativa <= 4; tentativa++) {
    execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(import.meta.dirname, 'mp3-windows.ps1'), '-Entrada', entrada, '-Saida', saida, '-Taxa', String(taxa), '-Kbps', String(kbps), '-Canais', String(canais)], { stdio: 'pipe' });
    info = quadrosMp3(fs.readFileSync(saida));
    if (info.taxa === taxa && info.segundos >= segundos) return info;
  }
  throw new Error(`${path.basename(saida)}: o MP3 saiu curto (${info.segundos.toFixed(3)} s) depois de 4 tentativas; o arquivo publicado não mudou`);
}
