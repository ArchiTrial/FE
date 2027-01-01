// Pure TypeScript ISO/IEC 18004 QR Code encoder (Byte mode, EC Level M, versions 1–10).
// Supports up to 213 UTF-8 bytes with zero external dependencies (scannable by phone cameras).

type VersionSpec = {
  ver: number;
  size: number;
  ecPerBlock: number;
  g1Blocks: number;
  g1Data: number;
  g2Blocks: number;
  g2Data: number;
  align: number[];
};

const VERSIONS: VersionSpec[] = [
  { ver: 1, size: 21, ecPerBlock: 10, g1Blocks: 1, g1Data: 16, g2Blocks: 0, g2Data: 0, align: [] },
  { ver: 2, size: 25, ecPerBlock: 16, g1Blocks: 1, g1Data: 28, g2Blocks: 0, g2Data: 0, align: [6, 18] },
  { ver: 3, size: 29, ecPerBlock: 26, g1Blocks: 1, g1Data: 44, g2Blocks: 0, g2Data: 0, align: [6, 22] },
  { ver: 4, size: 33, ecPerBlock: 18, g1Blocks: 2, g1Data: 32, g2Blocks: 0, g2Data: 0, align: [6, 26] },
  { ver: 5, size: 37, ecPerBlock: 24, g1Blocks: 2, g1Data: 43, g2Blocks: 0, g2Data: 0, align: [6, 30] },
  { ver: 6, size: 41, ecPerBlock: 16, g1Blocks: 4, g1Data: 27, g2Blocks: 0, g2Data: 0, align: [6, 34] },
  { ver: 7, size: 45, ecPerBlock: 18, g1Blocks: 4, g1Data: 31, g2Blocks: 0, g2Data: 0, align: [6, 22, 38] },
  { ver: 8, size: 49, ecPerBlock: 22, g1Blocks: 2, g1Data: 38, g2Blocks: 2, g2Data: 39, align: [6, 24, 42] },
  { ver: 9, size: 53, ecPerBlock: 22, g1Blocks: 3, g1Data: 36, g2Blocks: 2, g2Data: 37, align: [6, 26, 46] },
  { ver: 10, size: 57, ecPerBlock: 26, g1Blocks: 4, g1Data: 43, g2Blocks: 1, g2Data: 44, align: [6, 28, 50] },
];

// GF(256) log / antilog tables using primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11d)
const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
})();

const gfMul = (a: number, b: number) => (a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]);

function rsGenerator(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const root = EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data: Uint8Array, ecLen: number): Uint8Array {
  const gen = rsGenerator(ecLen);
  const rem = new Uint8Array(ecLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecLen - 1] = 0;
    for (let j = 0; j < ecLen; j++) {
      rem[j] ^= gfMul(gen[j + 1], factor);
    }
  }
  return rem;
}

function pushBits(out: number[], val: number, count: number) {
  for (let i = count - 1; i >= 0; i--) out.push((val >>> i) & 1);
}

function pickVersion(byteLen: number): VersionSpec {
  for (const spec of VERSIONS) {
    const cap = spec.g1Blocks * spec.g1Data + spec.g2Blocks * spec.g2Data;
    const countBits = spec.ver <= 9 ? 8 : 16;
    const headerBytes = Math.ceil((4 + countBits) / 8);
    if (byteLen + headerBytes <= cap) return spec;
  }
  return VERSIONS[VERSIONS.length - 1];
}

function buildCodewords(bytes: Uint8Array, spec: VersionSpec): Uint8Array {
  const totalData = spec.g1Blocks * spec.g1Data + spec.g2Blocks * spec.g2Data;
  const countBits = spec.ver <= 9 ? 8 : 16;
  const maxBytes = Math.floor((totalData * 8 - 4 - countBits) / 8);
  const payload = bytes.slice(0, Math.max(0, maxBytes));

  const bits: number[] = [];
  pushBits(bits, 0b0100, 4); // Byte mode indicator
  pushBits(bits, payload.length, countBits);
  for (const b of payload) pushBits(bits, b, 8);
  const remBits = totalData * 8 - bits.length;
  pushBits(bits, 0, Math.min(4, Math.max(0, remBits)));
  while (bits.length % 8 !== 0) bits.push(0);

  const data = new Uint8Array(totalData);
  const byteCount = Math.min(totalData, bits.length / 8);
  for (let i = 0; i < byteCount; i++) {
    let v = 0;
    for (let j = 0; j < 8; j++) v = (v << 1) | bits[i * 8 + j];
    data[i] = v;
  }
  for (let i = byteCount, pad = 0; i < totalData; i++, pad++) {
    data[i] = pad % 2 === 0 ? 0xec : 0x11;
  }

  // Split into RS blocks
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;
  for (let i = 0; i < spec.g1Blocks; i++) {
    const blk = data.slice(offset, offset + spec.g1Data);
    offset += spec.g1Data;
    dataBlocks.push(blk);
    ecBlocks.push(rsRemainder(blk, spec.ecPerBlock));
  }
  for (let i = 0; i < spec.g2Blocks; i++) {
    const blk = data.slice(offset, offset + spec.g2Data);
    offset += spec.g2Data;
    dataBlocks.push(blk);
    ecBlocks.push(rsRemainder(blk, spec.ecPerBlock));
  }

  // Interleave data codewords, then EC codewords
  const out: number[] = [];
  const maxDataLen = Math.max(spec.g1Data, spec.g2Data);
  for (let c = 0; c < maxDataLen; c++) {
    for (const blk of dataBlocks) if (c < blk.length) out.push(blk[c]);
  }
  for (let c = 0; c < spec.ecPerBlock; c++) {
    for (const ec of ecBlocks) out.push(ec[c]);
  }
  return new Uint8Array(out);
}

function formatBits(mask: number): number {
  // EC Level M = 0b00
  const data = (0b00 << 3) | (mask & 7);
  let rem = data << 10;
  for (let i = 0; i < 5; i++) {
    if (rem & (1 << (14 - i))) rem ^= 0x537 << (4 - i);
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function versionBits(ver: number): number {
  let rem = ver << 12;
  for (let i = 0; i < 6; i++) {
    if (rem & (1 << (17 - i))) rem ^= 0x1f25 << (5 - i);
  }
  return (ver << 12) | rem;
}

function maskCond(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0:
      return (r + c) % 2 === 0;
    case 1:
      return r % 2 === 0;
    case 2:
      return c % 3 === 0;
    case 3:
      return (r + c) % 3 === 0;
    case 4:
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    default:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
  }
}

function penalty(grid: boolean[][]): number {
  const n = grid.length;
  let score = 0;
  // Rule 1: runs of 5+ same color
  for (let r = 0; r < n; r++) {
    let run = 1;
    for (let c = 1; c < n; c++) {
      if (grid[r][c] === grid[r][c - 1]) run++;
      else {
        if (run >= 5) score += 3 + (run - 5);
        run = 1;
      }
    }
    if (run >= 5) score += 3 + (run - 5);
  }
  for (let c = 0; c < n; c++) {
    let run = 1;
    for (let r = 1; r < n; r++) {
      if (grid[r][c] === grid[r - 1][c]) run++;
      else {
        if (run >= 5) score += 3 + (run - 5);
        run = 1;
      }
    }
    if (run >= 5) score += 3 + (run - 5);
  }
  // Rule 2: 2x2 blocks
  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      const v = grid[r][c];
      if (grid[r][c + 1] === v && grid[r + 1][c] === v && grid[r + 1][c + 1] === v) score += 3;
    }
  }
  // Rule 4: dark ratio deviation from 50%
  let dark = 0;
  for (const row of grid) for (const cell of row) if (cell) dark++;
  const pct = (dark * 100) / (n * n);
  score += Math.floor(Math.abs(pct - 50) / 5) * 10;
  return score;
}

function makeMatrix(spec: VersionSpec, codewords: Uint8Array, mask: number): boolean[][] {
  const n = spec.size;
  const grid: boolean[][] = Array.from({ length: n }, () => Array(n).fill(false));
  const reserved: boolean[][] = Array.from({ length: n }, () => Array(n).fill(false));

  const set = (r: number, c: number, dark: boolean) => {
    if (r < 0 || c < 0 || r >= n || c >= n) return;
    grid[r][c] = dark;
    reserved[r][c] = true;
  };

  // Finder patterns + separators
  const drawFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || c < 0 || r >= n || c >= n) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const isDark =
          inOuter &&
          (dr === 0 ||
            dr === 6 ||
            dc === 0 ||
            dc === 6 ||
            (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        set(r, c, isDark);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, n - 7);
  drawFinder(n - 7, 0);

  // Timing patterns
  for (let i = 8; i < n - 8; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }

  // Alignment patterns
  for (const ar of spec.align) {
    for (const ac of spec.align) {
      if (reserved[ar][ac]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const isDark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          set(ar + dr, ac + dc, isDark);
        }
      }
    }
  }

  // Dark module
  set(4 * spec.ver + 9, 8, true);

  // Reserve format info areas
  for (let i = 0; i <= 8; i++) {
    if (!reserved[8][i]) reserved[8][i] = true;
    if (!reserved[i][8]) reserved[i][8] = true;
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][n - 1 - i] = true;
    reserved[n - 1 - i][8] = true;
  }

  // Version info (ver >= 7)
  if (spec.ver >= 7) {
    const vb = versionBits(spec.ver);
    for (let i = 0; i < 18; i++) {
      const dark = ((vb >>> i) & 1) === 1;
      const a = Math.floor(i / 3);
      const b = n - 11 + (i % 3);
      set(a, b, dark);
      set(b, a, dark);
    }
  }

  // Place data & EC bits in zigzag columns right-to-left
  const bits: number[] = [];
  for (const cw of codewords) pushBits(bits, cw, 8);
  let bitIdx = 0;
  let up = true;
  for (let col = n - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < n; step++) {
      const r = up ? n - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = col - dx;
        if (reserved[r][c]) continue;
        const raw = bitIdx < bits.length ? bits[bitIdx++] === 1 : false;
        grid[r][c] = maskCond(mask, r, c) ? !raw : raw;
      }
    }
    up = !up;
  }

  // Write format info
  const fb = formatBits(mask);
  for (let i = 0; i < 15; i++) {
    const dark = ((fb >>> i) & 1) === 1;
    // Left-top strip
    if (i < 6) grid[i][8] = dark;
    else if (i < 8) grid[i + 1][8] = dark;
    else grid[n - 15 + i][8] = dark;
    // Horizontal strip
    if (i < 8) grid[8][n - i - 1] = dark;
    else if (i < 9) grid[8][15 - i] = dark;
    else grid[8][15 - i - 1] = dark;
  }

  return grid;
}

export function encodeQR(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text);
  const spec = pickVersion(bytes.length);
  const codewords = buildCodewords(bytes, spec);
  let best = makeMatrix(spec, codewords, 0);
  let bestScore = penalty(best);
  for (let m = 1; m < 8; m++) {
    const candidate = makeMatrix(spec, codewords, m);
    const sc = penalty(candidate);
    if (sc < bestScore) {
      bestScore = sc;
      best = candidate;
    }
  }
  return best;
}

export function downloadQRPng(
  text: string,
  filename: string,
  caption?: { title: string; code: string; otp: string; note?: string },
) {
  const matrix = encodeQR(text);
  const n = matrix.length;
  const quiet = 4;
  const scale = 10;
  const qrSize = (n + quiet * 2) * scale;
  const extraH = caption ? 120 : 0;
  const canvas = document.createElement("canvas");
  canvas.width = qrSize;
  canvas.height = qrSize + extraH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "#0f172a";
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (matrix[r][c]) {
        ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
      }
    }
  }

  if (caption) {
    ctx.textAlign = "center";
    ctx.fillStyle = "#0f172a";
    ctx.font = "700 22px system-ui, -apple-system, sans-serif";
    ctx.fillText(caption.code + " · " + caption.title, qrSize / 2, qrSize + 24);
    ctx.fillStyle = "#324be0";
    ctx.font = "700 32px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText("OTP: " + caption.otp, qrSize / 2, qrSize + 68);
    if (caption.note) {
      ctx.fillStyle = "#64748b";
      ctx.font = "500 15px system-ui, -apple-system, sans-serif";
      ctx.fillText(caption.note, qrSize / 2, qrSize + 98);
    }
  }

  const a = document.createElement("a");
  a.href = canvas.toDataURL("image/png");
  a.download = filename.endsWith(".png") ? filename : filename + ".png";
  a.click();
}
