// Equipamentos: cálculo do custo à hora, avisos e código QR.
// Três coleções: "equipamentos" (a ficha, sem valores: o encarregado vê-a),
// "equipcustos" (os valores de cada máquina, com o mesmo id; o encarregado nunca os vê)
// e "equiphoras" (horas de máquina registadas por dia e por obra; cada registo passa logo a custo da obra).
// O mesmo cálculo está na base de dados (supabase/schema.sql, public.equip_custo_hora): mudar os dois juntos.

const n = (v: any): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const x = typeof v === "number" ? v : Number(String(v).replace(/\s/g, "").replace(",", "."));
  return isFinite(x) ? x : null;
};
export const r2 = (x: number) => Math.round((x + Number.EPSILON) * 100) / 100;

export type Calc = { valor: number | null; calculado: number | null; manual: boolean; linhas: [string, number][]; falta: string[] };

// Custo à hora:
// - próprio: [(aquisição − valor residual) ÷ vida útil (anos) + manutenção por ano + seguro por ano] ÷ horas de trabalho por ano
// - alugado: aluguer diário ÷ horas de trabalho por dia (8 se vazio)
// Se houver um valor escrito à mão em "custoHora", é esse que vale. Sempre com duas casas decimais.
export function custoHora(eq: any, c: any): Calc {
  c = c || {};
  const linhas: [string, number][] = [];
  const falta: string[] = [];
  let calculado: number | null = null;
  if ((eq && eq.regime) === "alugado") {
    const dia = n(c.aluguerDia), h = n(c.horasDia) || 8;
    if (dia === null) falta.push("aluguer diário");
    else { calculado = r2(dia / h); linhas.push(["Aluguer por dia", dia], ["Horas por dia", h]); }
  } else {
    const aq = n(c.aquisicaoValor), res = n(c.valorResidual) || 0, vida = n(c.vidaUtilAnos), ha = n(c.horasAno);
    const man = n(c.manutencaoAno) || 0, seg = n(c.seguroAno) || 0;
    if (aq === null) falta.push("valor de aquisição");
    if (!vida || vida <= 0) falta.push("vida útil (anos)");
    if (!ha || ha <= 0) falta.push("horas de trabalho por ano");
    if (!falta.length) {
      const dep = (aq! - res) / vida!;
      calculado = r2((dep + man + seg) / ha!);
      linhas.push(["Depreciação por ano", r2(dep)], ["Manutenção por ano", man], ["Seguro por ano", seg], ["Horas por ano", ha!]);
    }
  }
  const m = n(c.custoHora);
  const manual = m !== null;
  return { valor: manual ? r2(m!) : calculado, calculado, manual, linhas, falta };
}

// Avisos de seguro, inspeção e manutenção: vencido, ou a menos de 30 dias / 25 horas.
export type Aviso = { eqId: string; nome: string; tipo: string; txt: string; vencido: boolean };
export function horasAcumuladas(X: any, eq: any) {
  return (n(eq.horimetro) || 0) + X.list("equiphoras").filter((h: any) => h.equipamentoId === eq.id && (!eq.horimetroData || h.data > eq.horimetroData)).reduce((s: number, h: any) => s + (n(h.horas) || 0), 0);
}
export function avisosEquip(X: any, eq: any): Aviso[] {
  if (eq.ativo === false) return [];
  const hj: string = X.today();
  const lim = X.addDays(hj, 30);
  const out: Aviso[] = [];
  const nome = eq.designacao || eq.codigo || "Equipamento";
  const data = (campo: string, tipo: string) => {
    const d = eq[campo];
    if (!d || d > lim) return;
    const venc = d < hj;
    out.push({ eqId: eq.id, nome, tipo, vencido: venc, txt: venc ? `${tipo} vencido(a) desde ${X.fdate(d)}` : `${tipo} até ${X.fdate(d)}` });
  };
  data("seguroAte", "Seguro");
  data("inspecaoAte", "Inspeção");
  data("manutProxData", "Manutenção");
  const mh = n(eq.manutProxHoras);
  if (mh !== null) {
    const ac = horasAcumuladas(X, eq);
    if (mh - ac <= 25) out.push({ eqId: eq.id, nome, tipo: "Manutenção", vencido: ac >= mh, txt: ac >= mh ? `Manutenção passou das ${X.nf(mh, 0)} h (vai em ${X.nf(ac, 0)} h)` : `Manutenção às ${X.nf(mh, 0)} h (vai em ${X.nf(ac, 0)} h)` });
  }
  return out;
}
export const todosAvisosEquip = (X: any): Aviso[] => X.list("equipamentos").flatMap((e: any) => avisosEquip(X, e));

// Horas de máquina → custo da obra. Com contas reais é a base de dados que cria o custo
// (o encarregado não pode ver nem gravar valores); nesta versão local fá-lo a própria app.
export const custoIdDe = (horasId: string) => "eqh-" + horasId;
export function guardarHoras(X: any, reg: any) {
  const h = n(reg.horas) || 0;
  if (h <= 0) { apagarHoras(X, reg.id); return; }
  X.put("equiphoras", reg.id, { ...reg, horas: h });
  if (X.mode === "cloud") return;
  const eq = X.S.equipamentos[reg.equipamentoId] || {};
  // numa correção de horas mantém o custo à hora com que foi registado (como a base de dados)
  const antes = X.S.custos[custoIdDe(reg.id)];
  const ch = antes && antes.custoHora != null ? Number(antes.custoHora) : custoHora(eq, X.S.equipcustos[reg.equipamentoId]).valor || 0;
  X.put("custos", custoIdDe(reg.id), {
    id: custoIdDe(reg.id), obraId: reg.obraId, data: reg.data,
    desc: `Equipamento: ${eq.designacao || eq.codigo || ""} · ${X.nf(h, 1)} h × ${X.nf(ch, 2)} €/h`,
    entidade: eq.regime === "alugado" ? "Equipamento alugado" : "Equipamento próprio",
    artigoId: "", valor: r2(h * ch), origem: "equipamento", equipamentoId: reg.equipamentoId, horasId: reg.id, horas: h, custoHora: ch,
  });
}
export function apagarHoras(X: any, id: string) {
  if (X.S.equiphoras[id]) X.del("equiphoras", id);
  if (X.mode !== "cloud" && X.S.custos[custoIdDe(id)]) X.del("custos", custoIdDe(id));
}

// ---------- código QR (modo byte, correção M, versões 1 a 10) ----------
// Gerador pequeno e sem dependências, segundo a norma ISO/IEC 18004.
const ECC_M: [number, number, number, number][] = [
  // [blocos grupo 1, dados por bloco grupo 1, blocos grupo 2, dados por bloco grupo 2] ; ECC por bloco abaixo
  [1, 16, 0, 0], [1, 28, 0, 0], [1, 44, 0, 0], [2, 32, 0, 0], [2, 43, 0, 0],
  [4, 27, 0, 0], [4, 31, 0, 0], [2, 38, 2, 39], [3, 36, 2, 37], [4, 43, 1, 44],
];
const ECC_POR_BLOCO = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
const ALIGN: number[][] = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

function gfMul(x: number, y: number) {
  let z = 0;
  for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); if ((y >>> i) & 1) z ^= x; }
  return z & 0xff;
}
function rsDivisor(deg: number) {
  const r = new Array(deg).fill(0); r[deg - 1] = 1;
  let root = 1;
  for (let i = 0; i < deg; i++) {
    for (let j = 0; j < r.length; j++) { r[j] = gfMul(r[j], root); if (j + 1 < r.length) r[j] ^= r[j + 1]; }
    root = gfMul(root, 0x02);
  }
  return r;
}
function rsResto(data: number[], div: number[]) {
  const r = new Array(div.length).fill(0);
  for (const b of data) {
    const f = b ^ (r.shift() as number); r.push(0);
    div.forEach((c, i) => (r[i] ^= gfMul(c, f)));
  }
  return r;
}
export function qrMatriz(texto: string): boolean[][] {
  const bytes = Array.from(new TextEncoder().encode(texto));
  let v = 0;
  for (let i = 0; i < 10; i++) {
    const [b1, d1, b2, d2] = ECC_M[i];
    const cap = b1 * d1 + b2 * d2;
    const bits = 4 + (i < 9 ? 8 : 16) + bytes.length * 8;
    if (bits <= cap * 8) { v = i + 1; break; }
  }
  if (!v) throw new Error("Texto grande demais para o código QR.");
  const [b1, d1, b2, d2] = ECC_M[v - 1];
  const cap = b1 * d1 + b2 * d2;
  // dados
  const bb: number[] = [];
  const put = (val: number, len: number) => { for (let i = len - 1; i >= 0; i--) bb.push((val >>> i) & 1); };
  put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach((x) => put(x, 8));
  put(0, Math.min(4, cap * 8 - bb.length));
  while (bb.length % 8) bb.push(0);
  const cw: number[] = [];
  for (let i = 0; i < bb.length; i += 8) cw.push(parseInt(bb.slice(i, i + 8).join(""), 2));
  for (let p = 0xec; cw.length < cap; p ^= 0xec ^ 0x11) cw.push(p);
  // blocos e correção de erros
  const ecLen = ECC_POR_BLOCO[v - 1], div = rsDivisor(ecLen);
  const blocos: number[][] = [], ecs: number[][] = [];
  let k = 0;
  for (let i = 0; i < b1 + b2; i++) {
    const len = i < b1 ? d1 : d2;
    const b = cw.slice(k, k + len); k += len;
    blocos.push(b); ecs.push(rsResto(b, div));
  }
  const fin: number[] = [];
  const maxD = Math.max(d1, d2);
  for (let i = 0; i < maxD; i++) blocos.forEach((b) => { if (i < b.length) fin.push(b[i]); });
  for (let i = 0; i < ecLen; i++) ecs.forEach((e) => fin.push(e[i]));
  // matriz
  const size = v * 4 + 17;
  const m: boolean[][] = Array.from({ length: size }, () => new Array(size).fill(false));
  const fx: boolean[][] = Array.from({ length: size }, () => new Array(size).fill(false));
  const set = (x: number, y: number, on: boolean) => { m[y][x] = on; fx[y][x] = true; };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  const finder = (cx: number, cy: number) => {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x < 0 || y < 0 || x >= size || y >= size) continue;
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      set(x, y, d !== 2 && d !== 4);
    }
  };
  finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
  const al = ALIGN[v - 1];
  al.forEach((ay, i) => al.forEach((ax, j) => {
    if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) return;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }));
  // reservar zonas de formato e versão
  const formato = (mask: number) => {
    const dataF = (0 << 3) | mask; // nível M = 00
    let rem = dataF;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const bits = ((dataF << 10) | rem) ^ 0x5412;
    const g = (i: number) => ((bits >>> i) & 1) !== 0;
    for (let i = 0; i <= 5; i++) set(8, i, g(i));
    set(8, 7, g(6)); set(8, 8, g(7)); set(7, 8, g(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, g(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, g(i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, g(i));
    set(8, size - 8, true);
  };
  formato(0);
  if (v >= 7) {
    let rem = v;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const bits = (v << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const bit = ((bits >>> i) & 1) !== 0, a = size - 11 + (i % 3), b = Math.floor(i / 3);
      set(a, b, bit); set(b, a, bit);
    }
  }
  // dados em zigue-zague
  let bi = 0;
  const total = fin.length * 8;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
      const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - vert : vert;
      if (!fx[y][x] && bi < total) { m[y][x] = ((fin[bi >>> 3] >>> (7 - (bi & 7))) & 1) !== 0; bi++; }
    }
  }
  // máscara com menor penalização
  const mascara = (k: number, x: number, y: number) => [
    (x + y) % 2 === 0, y % 2 === 0, x % 3 === 0, (x + y) % 3 === 0, (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
    ((x * y) % 2) + ((x * y) % 3) === 0, (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
  ][k];
  const aplicar = (k: number) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fx[y][x] && mascara(k, x, y)) m[y][x] = !m[y][x]; };
  const penal = () => {
    let p = 0;
    for (let y = 0; y < size; y++) for (const hor of [true, false]) {
      let run = 1;
      for (let x = 1; x < size; x++) {
        const a = hor ? m[y][x] : m[x][y], b = hor ? m[y][x - 1] : m[x - 1][y];
        if (a === b) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1;
      }
    }
    for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++) { const c = m[y][x]; if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) p += 3; }
    const pat = [true, false, true, true, true, false, true, false, false, false, false];
    for (let y = 0; y < size; y++) for (let x = 0; x + 11 <= size; x++) for (const hor of [true, false]) {
      let a = true, b = true;
      for (let i = 0; i < 11; i++) { const c = hor ? m[y][x + i] : m[x + i][y]; if (c !== pat[i]) a = false; if (c !== pat[10 - i]) b = false; }
      if (a) p += 40; if (b) p += 40;
    }
    let esc = 0; m.forEach((r) => r.forEach((c) => c && esc++));
    p += Math.floor(Math.abs(esc * 20 - size * size * 10) / (size * size)) * 10;
    return p;
  };
  let melhor = 0, min = Infinity;
  for (let k = 0; k < 8; k++) { aplicar(k); formato(k); const p = penal(); if (p < min) { min = p; melhor = k; } aplicar(k); }
  aplicar(melhor); formato(melhor);
  return m;
}
// SVG com margem de 4 módulos (zona de silêncio).
export function qrSvg(texto: string, px = 4) {
  const m = qrMatriz(texto), s = m.length, t = (s + 8) * px;
  let d = "";
  m.forEach((r, y) => r.forEach((c, x) => { if (c) d += `M${(x + 4) * px},${(y + 4) * px}h${px}v${px}h-${px}z`; }));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${t} ${t}" width="${t}" height="${t}" shape-rendering="crispEdges"><rect width="${t}" height="${t}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
