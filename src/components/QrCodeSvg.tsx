import {brand} from '../design-system/tokens'
import React from 'react';

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function isFinderCell(r: number, c: number, size: number): { inFinder: boolean; filled: boolean } {
  const corners: [number, number][] = [
    [0, 0],
    [0, size - 7],
    [size - 7, 0],
  ];
  for (const [top, left] of corners) {
    if (r >= top && r < top + 7 && c >= left && c < left + 7) {
      const dr = r - top;
      const dc = c - left;
      const onOuter = dr === 0 || dr === 6 || dc === 0 || dc === 6;
      const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
      return { inFinder: true, filled: onOuter || inCore };
    }
  }
  // Quiet separator border around finders
  const inSep =
    (r === 7 && c <= 7) ||
    (c === 7 && r <= 7) ||
    (r === 7 && c >= size - 8) ||
    (c === size - 8 && r <= 7) ||
    (r === size - 8 && c <= 7) ||
    (c === 7 && r >= size - 8);
  if (inSep) return { inFinder: true, filled: false };
  return { inFinder: false, filled: false };
}

export function QrCodeSvg({
  value,
  size = 136,
  label = 'Stand QR code',
}: {
  value: string;
  size?: number;
  label?: string;
}) {
  const modules = 21;
  const seed = hashString(value || 'kapt-stand');
  const cells: { r: number; c: number }[] = [];

  for (let r = 0; r < modules; r++) {
    for (let c = 0; c < modules; c++) {
      const finder = isFinderCell(r, c, modules);
      if (finder.inFinder) {
        if (finder.filled) cells.push({ r, c });
        continue;
      }
      if (r === 6 || c === 6) {
        if ((r + c) % 2 === 0) cells.push({ r, c });
        continue;
      }
      const mix = hashString(`${seed}-${r * 31 + c}-${value.slice(c % Math.max(1, value.length))}`);
      if (mix % 10 < 5) {
        cells.push({ r, c });
      }
    }
  }

  return (
    <div
      className="inline-flex items-center justify-center p-2 bg-white border border-border rounded-xl"
      role="img"
      aria-label={label}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${modules} ${modules}`}
        shapeRendering="crispEdges"
      >
        <rect width={modules} height={modules} fill={brand.white} />
        {cells.map((cell) => (
          <rect
            key={`${cell.r}-${cell.c}`}
            x={cell.c}
            y={cell.r}
            width={1}
            height={1}
            fill={brand.black}
          />
        ))}
      </svg>
    </div>
  );
}
