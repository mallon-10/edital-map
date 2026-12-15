// Gera public/geo/brasil-topo.svg, a figura de fundo do topo da página inicial: contorno das UFs (public/geo/estados.json),
// sigla de cada uma no ponto do rótulo (estados-rotulos.json) e uma grade, num plano que o CSS inclina. Só desenho: nenhum
// número. Rodar de novo depois de `npm run gerar:estados`: node scripts/gerar-mapa-topo.mjs
import { readFile, writeFile } from 'node:fs/promises';

const estados = JSON.parse(await readFile('public/geo/estados.json', 'utf8'));
const rotulos = JSON.parse(await readFile('public/geo/estados-rotulos.json', 'utf8'));

const LARGURA = 1600;
const ALTURA = 1000;
const ESCALA = 22; // px por grau
const LON0 = -74.2;
const LAT0 = 5.6;
const COS = Math.cos((15 * Math.PI) / 180); // latitude média do Brasil
const larguraBrasil = (74.2 - 34.6) * COS * ESCALA;
const DX = (LARGURA - larguraBrasil) / 2;
const DY = 70;

const px = ([lon, lat]) => [DX + (lon - LON0) * COS * ESCALA, DY + (LAT0 - lat) * ESCALA];
const r1 = (n) => Math.round(n * 10) / 10;

function caminho(anel) {
  const pts = [];
  for (const c of anel) {
    const p = px(c);
    const u = pts[pts.length - 1];
    if (!u || Math.hypot(p[0] - u[0], p[1] - u[1]) >= 1.6) pts.push(p);
  }
  return pts.length < 3 ? '' : 'M' + pts.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L') + 'Z';
}

const formas = estados.features
  .map((f) => {
    const g = f.geometry;
    const poligonos = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    return poligonos.map((p) => caminho(p[0])).join('');
  })
  .join('');

const grade = [];
for (let x = 0; x <= LARGURA; x += 50) grade.push(`M${x} 0V${ALTURA}`);
for (let y = 0; y <= ALTURA; y += 50) grade.push(`M0 ${y}H${LARGURA}`);

const siglas = rotulos.features
  .map((f) => {
    const [x, y] = px(f.geometry.coordinates);
    return `<circle cx="${r1(x)}" cy="${r1(y)}" r="9" fill="#ff5a1f" fill-opacity=".16"/><circle cx="${r1(x)}" cy="${r1(y)}" r="4" fill="#ff5a1f"/><text x="${r1(x)}" y="${r1(y + 22)}">${f.properties.uf}</text>`;
  })
  .join('');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LARGURA} ${ALTURA}" width="${LARGURA}" height="${ALTURA}">
<path d="${grade.join('')}" stroke="#0c2340" stroke-opacity=".07" stroke-width="1" fill="none"/>
<path d="${formas}" fill="#ffffff" fill-opacity=".72" stroke="#0c2340" stroke-opacity=".42" stroke-width="1.3" stroke-linejoin="round"/>
<g font-family="'JetBrains Mono',ui-monospace,Menlo,Consolas,monospace" font-size="15" font-weight="600" letter-spacing="1" fill="#0c2340" fill-opacity=".55" text-anchor="middle">${siglas}</g>
</svg>
`;

await writeFile('public/geo/brasil-topo.svg', svg);
console.log('public/geo/brasil-topo.svg', (svg.length / 1024).toFixed(1), 'KB');
