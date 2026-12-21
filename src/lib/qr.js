// Pure-JS deterministic 21x21 QR-style matrix generator (zero external CDN)
function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function drawFinder(grid, r0, c0) {
  for (let r = 0; r < 7; r += 1) {
    for (let c = 0; c < 7; c += 1) {
      const border = r === 0 || r === 6 || c === 0 || c === 6;
      const center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
      grid[r0 + r][c0 + c] = border || center ? 1 : 0;
    }
  }
}

export function generateQrMatrix(value) {
  const size = 21;
  const grid = Array.from({ length: size }, () => Array(size).fill(0));
  drawFinder(grid, 0, 0);
  drawFinder(grid, 0, size - 7);
  drawFinder(grid, size - 7, 0);

  for (let i = 8; i < size - 8; i += 1) {
    grid[6][i] = i % 2 === 0 ? 1 : 0;
    grid[i][6] = i % 2 === 0 ? 1 : 0;
  }

  let seed = hashStr(String(value || 'TETRIX'));
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const inTL = r < 8 && c < 8;
      const inTR = r < 8 && c >= size - 8;
      const inBL = r >= size - 8 && c < 8;
      if (inTL || inTR || inBL || r === 6 || c === 6) continue;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      grid[r][c] = (seed >>> 24) % 2;
    }
  }
  return grid;
}
