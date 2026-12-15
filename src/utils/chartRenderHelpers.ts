import {
  Candle,
  ChartDrawing,
  ChartIndicator,
  DrawingLineStyle,
} from '../types/trading';

export interface IndicatorHitSeries {
  id: string;
  category: 'trend' | 'oscillator';
  points: Array<{ x: number; y: number }>;
  paneTop?: number;
  paneBottom?: number;
}

export function applyLineDash(
  ctx: CanvasRenderingContext2D,
  style?: DrawingLineStyle,
  lineWidth = 1.5
) {
  if (style === 'dashed') {
    ctx.setLineDash([Math.max(6, lineWidth * 3), Math.max(4, lineWidth * 2)]);
  } else if (style === 'dotted') {
    ctx.setLineDash([Math.max(1.5, lineWidth), Math.max(3, lineWidth * 2)]);
  } else {
    ctx.setLineDash([]);
  }
}

export function toHeikenAshiCandles(candles: Candle[]): Candle[] {
  if (candles.length === 0) return [];
  const res: Candle[] = new Array(candles.length);
  let prevHaOpen = (candles[0].open + candles[0].close) / 2;
  let prevHaClose =
    (candles[0].open + candles[0].high + candles[0].low + candles[0].close) / 4;
  res[0] = {
    time: candles[0].time,
    open: prevHaOpen,
    high: Math.max(candles[0].high, prevHaOpen, prevHaClose),
    low: Math.min(candles[0].low, prevHaOpen, prevHaClose),
    close: prevHaClose,
  };
  for (let i = 1; i < candles.length; i++) {
    const c = candles[i];
    const haClose = (c.open + c.high + c.low + c.close) / 4;
    const haOpen = (prevHaOpen + prevHaClose) / 2;
    res[i] = {
      time: c.time,
      open: haOpen,
      high: Math.max(c.high, haOpen, haClose),
      low: Math.min(c.low, haOpen, haClose),
      close: haClose,
    };
    prevHaOpen = haOpen;
    prevHaClose = haClose;
  }
  return res;
}

export function drawRoundedBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function getDrawingAnchorCoords(
  d: ChartDrawing,
  timeToX: (t: number) => number,
  priceToY: (p: number) => number,
  width: number
): Array<{ x: number; y: number }> {
  const x1 = d.type === 'horizontal' ? Math.max(60, Math.min(width - 100, timeToX(d.t1))) : timeToX(d.t1);
  const y1 = priceToY(d.p1);
  if (d.type === 'horizontal' || d.type === 'vertical' || d.type === 'cross_line') {
    return [{ x: x1, y: y1 }];
  }
  const x2 = timeToX(d.t2 ?? d.t1);
  const y2 = priceToY(d.p2 ?? d.p1);
  if (d.t3 !== undefined && d.p3 !== undefined) {
    return [
      { x: x1, y: y1 },
      { x: x2, y: y2 },
      { x: timeToX(d.t3), y: priceToY(d.p3) },
    ];
  }
  return [
    { x: x1, y: y1 },
    { x: x2, y: y2 },
  ];
}

function distToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function distToLine(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return Math.hypot(px - x1, py - y1);
  return Math.abs(dy * px - dx * py + x2 * y1 - y2 * x1) / len;
}

export function hitTestDrawings(
  drawings: ChartDrawing[],
  mx: number,
  my: number,
  timeToX: (t: number) => number,
  priceToY: (p: number) => number,
  width: number,
  mainHeight: number
): { id: string; handleIndex: number | null } | null {
  for (let i = drawings.length - 1; i >= 0; i--) {
    const d = drawings[i];
    if (d.visible === false) continue;

    const anchors = getDrawingAnchorCoords(d, timeToX, priceToY, width);
    for (let h = 0; h < anchors.length; h++) {
      if (Math.hypot(mx - anchors[h].x, my - anchors[h].y) <= 13) {
        return { id: d.id, handleIndex: h };
      }
    }

    const x1 = timeToX(d.t1);
    const y1 = priceToY(d.p1);
    const x2 = timeToX(d.t2 ?? d.t1);
    const y2 = priceToY(d.p2 ?? d.p1);

    if (d.type === 'horizontal') {
      if (Math.abs(my - y1) <= 9) return { id: d.id, handleIndex: null };
    } else if (d.type === 'vertical') {
      if (Math.abs(mx - x1) <= 9 && my <= mainHeight) return { id: d.id, handleIndex: null };
    } else if (d.type === 'cross_line') {
      if (Math.abs(my - y1) <= 9 || Math.abs(mx - x1) <= 9) return { id: d.id, handleIndex: null };
    } else if (d.type === 'extended_line') {
      if (distToLine(mx, my, x1, y1, x2, y2) <= 9) return { id: d.id, handleIndex: null };
    } else if (d.type === 'ray') {
      const dot = (mx - x1) * (x2 - x1) + (my - y1) * (y2 - y1);
      if (dot >= -12 && distToLine(mx, my, x1, y1, x2, y2) <= 9) {
        return { id: d.id, handleIndex: null };
      }
    } else if (
      d.type === 'rectangle' ||
      d.type === 'date_price_range' ||
      d.type === 'gann_box' ||
      d.type === 'fibonacci_retracement'
    ) {
      const minX = Math.min(x1, x2) - 8;
      const maxX = Math.max(x1, x2) + 8;
      const minY = Math.min(y1, y2) - 8;
      const maxY = Math.max(y1, y2) + 8;
      if (mx >= minX && mx <= maxX && my >= minY && my <= maxY) {
        return { id: d.id, handleIndex: null };
      }
    } else if (d.type === 'date_range' || d.type === 'cyclic_lines') {
      if (Math.abs(mx - x1) <= 9 || Math.abs(mx - x2) <= 9) return { id: d.id, handleIndex: null };
      if (d.type === 'date_range' && mx >= Math.min(x1, x2) && mx <= Math.max(x1, x2)) {
        return { id: d.id, handleIndex: null };
      }
    } else if (d.type === 'price_range') {
      if (my >= Math.min(y1, y2) - 8 && my <= Math.max(y1, y2) + 8) {
        return { id: d.id, handleIndex: null };
      }
    } else if (anchors.length === 3) {
      const a0 = anchors[0];
      const a1 = anchors[1];
      const a2 = anchors[2];
      if (
        distToSegment(mx, my, a0.x, a0.y, a1.x, a1.y) <= 10 ||
        distToSegment(mx, my, a1.x, a1.y, a2.x, a2.y) <= 10 ||
        distToSegment(mx, my, a2.x, a2.y, a0.x, a0.y) <= 10
      ) {
        return { id: d.id, handleIndex: null };
      }
    } else {
      if (distToSegment(mx, my, x1, y1, x2, y2) <= 10) {
        return { id: d.id, handleIndex: null };
      }
    }
  }
  return null;
}

export function drawSingleDrawing(
  ctx: CanvasRenderingContext2D,
  d: ChartDrawing,
  isSelected: boolean,
  timeToX: (t: number) => number,
  priceToY: (p: number) => number,
  width: number,
  mainHeight: number,
  decimals: number,
  ivMs: number
) {
  if (d.visible === false) return;

  const lw = Math.max(1, Math.min(5, d.lineWidth || 1));
  const x1 = timeToX(d.t1);
  const y1 = priceToY(d.p1);
  const x2 = timeToX(d.t2 ?? d.t1);
  const y2 = priceToY(d.p2 ?? d.p1);
  const x3 = timeToX(d.t3 ?? d.t2 ?? d.t1);
  const y3 = priceToY(d.p3 ?? d.p2 ?? d.p1);

  ctx.save();
  ctx.strokeStyle = d.color;
  ctx.fillStyle = d.color;
  ctx.lineWidth = lw;
  applyLineDash(ctx, d.lineStyle, lw);

  const extendRay = (ax: number, ay: number, bx: number, by: number, bothSides = false) => {
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    if (len < 1) return;
    const scale = Math.max(width, mainHeight) * 2.5;
    const ux = (dx / len) * scale;
    const uy = (dy / len) * scale;
    ctx.beginPath();
    if (bothSides) {
      ctx.moveTo(ax - ux, ay - uy);
    } else {
      ctx.moveTo(ax, ay);
    }
    ctx.lineTo(ax + ux, ay + uy);
    ctx.stroke();
  };

  switch (d.type) {
    case 'horizontal': {
      ctx.beginPath();
      ctx.moveTo(0, y1);
      ctx.lineTo(width, y1);
      ctx.stroke();
      break;
    }
    case 'vertical': {
      ctx.beginPath();
      ctx.moveTo(x1, 0);
      ctx.lineTo(x1, mainHeight);
      ctx.stroke();
      break;
    }
    case 'cross_line': {
      ctx.beginPath();
      ctx.moveTo(0, y1);
      ctx.lineTo(width, y1);
      ctx.moveTo(x1, 0);
      ctx.lineTo(x1, mainHeight);
      ctx.stroke();
      break;
    }
    case 'trendline': {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      break;
    }
    case 'extended_line': {
      extendRay(x1, y1, x2, y2, true);
      break;
    }
    case 'ray': {
      extendRay(x1, y1, x2, y2, false);
      break;
    }
    case 'trend_angle': {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.setLineDash([3, 3]);
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 + Math.max(48, Math.abs(x2 - x1) * 0.55), y1);
      ctx.stroke();
      ctx.setLineDash([]);
      const angleRad = Math.atan2(y1 - y2, x2 - x1);
      const deg = Math.round((angleRad * 180) / Math.PI);
      ctx.beginPath();
      ctx.arc(x1, y1, 26, angleRad < 0 ? angleRad : 0, angleRad < 0 ? 0 : angleRad, false);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.font = '600 10.5px "JetBrains Mono", monospace';
      ctx.fillText(`${deg}°`, x1 + 32, y1 - 8);
      break;
    }
    case 'rectangle': {
      const rx = Math.min(x1, x2);
      const ry = Math.min(y1, y2);
      const rw = Math.abs(x2 - x1);
      const rh = Math.abs(y2 - y1);
      ctx.save();
      ctx.globalAlpha = 0.14;
      ctx.fillRect(rx, ry, rw, rh);
      ctx.restore();
      ctx.strokeRect(rx, ry, rw, rh);
      break;
    }
    case 'triangle': {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.closePath();
      ctx.save();
      ctx.globalAlpha = 0.14;
      ctx.fill();
      ctx.restore();
      ctx.stroke();
      break;
    }
    case 'arc':
    case 'curve': {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(x3, y3, x2, y2);
      ctx.stroke();
      if (d.type === 'arc') {
        ctx.save();
        ctx.globalAlpha = 0.1;
        ctx.lineTo(x1, y1);
        ctx.fill();
        ctx.restore();
      }
      break;
    }
    case 'parallel_channel': {
      const offX = x3 - x1;
      const offY = y3 - y1;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x2 + offX, y2 + offY);
      ctx.lineTo(x1 + offX, y1 + offY);
      ctx.closePath();
      ctx.save();
      ctx.globalAlpha = 0.12;
      ctx.fill();
      ctx.restore();

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.moveTo(x1 + offX, y1 + offY);
      ctx.lineTo(x2 + offX, y2 + offY);
      ctx.stroke();

      ctx.setLineDash([4, 4]);
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(x1 + offX / 2, y1 + offY / 2);
      ctx.lineTo(x2 + offX / 2, y2 + offY / 2);
      ctx.stroke();
      break;
    }
    case 'disjoint_channel': {
      const slope = x2 !== x1 ? (y2 - y1) / (x2 - x1) : 0;
      const y3End = y3 - slope * (x2 - x1);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x2, y3End);
      ctx.lineTo(x1, y3);
      ctx.closePath();
      ctx.save();
      ctx.globalAlpha = 0.11;
      ctx.fill();
      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.moveTo(x1, y3);
      ctx.lineTo(x2, y3End);
      ctx.stroke();
      break;
    }
    case 'flat_top_bottom': {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y1);
      ctx.lineTo(x2, y3);
      ctx.lineTo(x1, y2);
      ctx.closePath();
      ctx.save();
      ctx.globalAlpha = 0.12;
      ctx.fill();
      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y1);
      ctx.moveTo(x1, y2);
      ctx.lineTo(x2, y3);
      ctx.stroke();
      break;
    }
    case 'cyclic_lines': {
      const stepPx = Math.max(16, Math.abs(x2 - x1));
      const startX = x1 % stepPx;
      ctx.beginPath();
      for (let cx = startX - stepPx; cx <= width + stepPx; cx += stepPx) {
        ctx.moveTo(cx, 0);
        ctx.lineTo(cx, mainHeight);
      }
      ctx.stroke();
      break;
    }
    case 'date_range': {
      const rx = Math.min(x1, x2);
      const rw = Math.abs(x2 - x1);
      ctx.save();
      ctx.globalAlpha = 0.12;
      ctx.fillRect(rx, 0, rw, mainHeight);
      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(x1, 0);
      ctx.lineTo(x1, mainHeight);
      ctx.moveTo(x2, 0);
      ctx.lineTo(x2, mainHeight);
      ctx.stroke();
      const bars = Math.max(1, Math.round(Math.abs((d.t2 ?? d.t1) - d.t1) / Math.max(1000, ivMs)));
      const label = `${bars} bars`;
      ctx.font = '600 10.5px "JetBrains Mono", monospace';
      const tw = ctx.measureText(label).width + 12;
      drawRoundedBox(ctx, (x1 + x2) / 2 - tw / 2, Math.max(24, y1 - 12), tw, 20, 4);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, (x1 + x2) / 2, Math.max(34, y1 - 2));
      break;
    }
    case 'price_range': {
      const ry = Math.min(y1, y2);
      const rh = Math.abs(y2 - y1);
      ctx.save();
      ctx.globalAlpha = 0.12;
      ctx.fillRect(Math.min(x1, x2) - 30, ry, Math.max(60, Math.abs(x2 - x1) + 60), rh);
      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(Math.min(x1, x2) - 30, y1);
      ctx.lineTo(Math.max(x1, x2) + 30, y1);
      ctx.moveTo(Math.min(x1, x2) - 30, y2);
      ctx.lineTo(Math.max(x1, x2) + 30, y2);
      ctx.moveTo((x1 + x2) / 2, y1);
      ctx.lineTo((x1 + x2) / 2, y2);
      ctx.stroke();
      const diff = (d.p2 ?? d.p1) - d.p1;
      const pct = d.p1 !== 0 ? (diff / d.p1) * 100 : 0;
      const label = `${diff >= 0 ? '+' : ''}${diff.toFixed(decimals)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%)`;
      ctx.font = '600 10.5px "JetBrains Mono", monospace';
      const tw = ctx.measureText(label).width + 12;
      drawRoundedBox(ctx, (x1 + x2) / 2 - tw / 2, ry + rh / 2 - 10, tw, 20, 4);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, (x1 + x2) / 2, ry + rh / 2);
      break;
    }
    case 'date_price_range': {
      const rx = Math.min(x1, x2);
      const ry = Math.min(y1, y2);
      const rw = Math.abs(x2 - x1);
      const rh = Math.abs(y2 - y1);
      ctx.save();
      ctx.globalAlpha = 0.13;
      ctx.fillRect(rx, ry, rw, rh);
      ctx.restore();
      ctx.strokeRect(rx, ry, rw, rh);
      const bars = Math.max(1, Math.round(Math.abs((d.t2 ?? d.t1) - d.t1) / Math.max(1000, ivMs)));
      const diff = (d.p2 ?? d.p1) - d.p1;
      const label = `${bars} bars · ${diff >= 0 ? '+' : ''}${diff.toFixed(decimals)}`;
      ctx.font = '600 10px "JetBrains Mono", monospace';
      const tw = ctx.measureText(label).width + 12;
      drawRoundedBox(ctx, rx + rw / 2 - tw / 2, ry + rh + 6, tw, 19, 4);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, rx + rw / 2, ry + rh + 15.5);
      break;
    }
    case 'fibonacci_retracement': {
      const levels = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
      const leftX = Math.min(x1, x2);
      const rightX = Math.max(x1, x2);
      const pStart = d.p1;
      const pEnd = d.p2 ?? d.p1;
      ctx.setLineDash([4, 3]);
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      applyLineDash(ctx, d.lineStyle, lw);
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      for (const lv of levels) {
        const pVal = pStart + (pEnd - pStart) * lv;
        const ly = priceToY(pVal);
        ctx.beginPath();
        ctx.moveTo(leftX, ly);
        ctx.lineTo(rightX, ly);
        ctx.stroke();
        ctx.fillText(`${lv} (${pVal.toFixed(decimals)})`, leftX + 4, ly - 2);
      }
      break;
    }
    case 'fibonacci_fan': {
      const ratios = [0.236, 0.382, 0.5, 0.618, 0.786, 1];
      for (const r of ratios) {
        const ty = y1 + (y2 - y1) * r;
        extendRay(x1, y1, x2, ty, false);
      }
      break;
    }
    case 'gann_box': {
      const rx = Math.min(x1, x2);
      const ry = Math.min(y1, y2);
      const rw = Math.abs(x2 - x1);
      const rh = Math.abs(y2 - y1);
      ctx.save();
      ctx.globalAlpha = 0.08;
      ctx.fillRect(rx, ry, rw, rh);
      ctx.restore();
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.setLineDash([3, 3]);
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      for (const f of [0.25, 0.5, 0.75]) {
        ctx.moveTo(rx + rw * f, ry);
        ctx.lineTo(rx + rw * f, ry + rh);
        ctx.moveTo(rx, ry + rh * f);
        ctx.lineTo(rx + rw, ry + rh * f);
      }
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + rw, ry + rh);
      ctx.moveTo(rx, ry + rh);
      ctx.lineTo(rx + rw, ry);
      ctx.stroke();
      break;
    }
    case 'pitchfork': {
      const mx = (x2 + x3) / 2;
      const my = (y2 + y3) / 2;
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.stroke();
      extendRay(x1, y1, mx, my, false);
      extendRay(x2, y2, x2 + (mx - x1), y2 + (my - y1), false);
      extendRay(x3, y3, x3 + (mx - x1), y3 + (my - y1), false);
      break;
    }
    case 'pitchfan': {
      const ratios = [0, 0.25, 0.5, 0.75, 1];
      for (const r of ratios) {
        const tx = x2 + (x3 - x2) * r;
        const ty = y2 + (y3 - y2) * r;
        extendRay(x1, y1, tx, ty, false);
      }
      break;
    }
  }

  // Right price badge when horizontal or selected (matches Screenshot_2026-12-15_092952 '289.970')
  if ((d.type === 'horizontal' || isSelected) && y1 > 10 && y1 < mainHeight - 10) {
    const label = d.p1.toFixed(decimals);
    ctx.font = '700 10.5px "JetBrains Mono", monospace';
    const pw = ctx.measureText(label).width + 12;
    const px = width - pw - 4;
    drawRoundedBox(ctx, px, y1 - 9, pw, 18, 3);
    ctx.fillStyle = isSelected ? '#444C64' : '#2E3449';
    ctx.fill();
    ctx.fillStyle = '#E6EAF5';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, px + pw / 2, y1 + 0.5);
  }

  // White-rimmed circular drag handles on selected drawing (matches Screenshot_2026-12-15_092952)
  if (isSelected) {
    const anchors = getDrawingAnchorCoords(d, timeToX, priceToY, width);
    ctx.setLineDash([]);
    for (const a of anchors) {
      ctx.beginPath();
      ctx.arc(a.x, a.y, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = d.color;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
    }
  }

  ctx.restore();
}

function calcSmaArray(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = new Array(values.length).fill(null);
  if (period < 1) return out;
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

function calcEmaArray(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = new Array(values.length).fill(null);
  if (values.length === 0) return out;
  const k = 2 / (Math.max(1, period) + 1);
  let ema = values[0];
  for (let i = 0; i < values.length; i++) {
    ema = i === 0 ? values[0] : values[i] * k + ema * (1 - k);
    if (i >= Math.min(values.length - 1, Math.max(0, period - 1))) {
      out[i] = ema;
    }
  }
  return out;
}

function calcAtrArray(candles: Candle[], period: number): Array<number | null> {
  const tr: number[] = candles.map((c, i) => {
    if (i === 0) return c.high - c.low;
    const prevC = candles[i - 1].close;
    return Math.max(c.high - c.low, Math.abs(c.high - prevC), Math.abs(c.low - prevC));
  });
  return calcEmaArray(tr, period);
}

export function renderTrendIndicators(
  ctx: CanvasRenderingContext2D,
  indicators: ChartIndicator[],
  selectedId: string | null,
  allCandles: Candle[],
  visStartIdx: number,
  visEndIdx: number,
  timeToX: (t: number) => number,
  priceToY: (p: number) => number,
  ivMs: number,
  hitCollector: IndicatorHitSeries[]
) {
  const trendList = indicators.filter((x) => x.category === 'trend' && x.visible);
  if (trendList.length === 0 || allCandles.length === 0) return;

  const closes = allCandles.map((c) => c.close);
  const startWarm = Math.max(0, visStartIdx - 120);
  const sliceCandles = allCandles.slice(startWarm, visEndIdx + 1);
  const sliceCloses = closes.slice(startWarm, visEndIdx + 1);
  const baseVisOffset = Math.max(0, visStartIdx - startWarm);

  const strokePts = (
    pts: Array<{ x: number; y: number }>,
    color: string,
    lw: number,
    style?: DrawingLineStyle
  ) => {
    if (pts.length < 2) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    applyLineDash(ctx, style, lw);
    ctx.beginPath();
    pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.stroke();
    ctx.restore();
  };

  for (const ind of trendList) {
    const pOffset = ind.priceOffset ?? 0;
    const bOffsetMs = (ind.barOffset ?? 0) * ivMs;
    const lw = Math.max(1, Math.min(5, ind.lineWidth || 2));
    const isSel = ind.id === selectedId;
    const primaryHitPts: Array<{ x: number; y: number }> = [];

    const toPt = (localIdx: number, val: number) => ({
      x: timeToX(sliceCandles[localIdx].time + bOffsetMs),
      y: priceToY(val + pOffset),
    });

    switch (ind.type) {
      case 'moving_average': {
        const sma = calcSmaArray(sliceCloses, ind.period);
        for (let i = baseVisOffset; i < sliceCandles.length; i++) {
          if (sma[i] !== null) primaryHitPts.push(toPt(i, sma[i]!));
        }
        strokePts(primaryHitPts, ind.color, lw, ind.lineStyle);
        break;
      }

      case 'bollinger_bands': {
        const mult = ind.multiplier ?? 2;
        const p = Math.max(2, ind.period);
        const upper: Array<{ x: number; y: number }> = [];
        const lower: Array<{ x: number; y: number }> = [];
        for (let i = Math.max(p - 1, baseVisOffset); i < sliceCloses.length; i++) {
          let sum = 0;
          for (let j = 0; j < p; j++) sum += sliceCloses[i - j];
          const mean = sum / p;
          let sq = 0;
          for (let j = 0; j < p; j++) sq += (sliceCloses[i - j] - mean) ** 2;
          const sd = Math.sqrt(sq / p);
          const midPt = toPt(i, mean);
          primaryHitPts.push(midPt);
          upper.push(toPt(i, mean + mult * sd));
          lower.push(toPt(i, mean - mult * sd));
        }
        if (upper.length > 1) {
          ctx.save();
          ctx.fillStyle = ind.color;
          ctx.globalAlpha = 0.08;
          ctx.beginPath();
          upper.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
          for (let k = lower.length - 1; k >= 0; k--) ctx.lineTo(lower[k].x, lower[k].y);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        strokePts(upper, ind.color, lw, ind.lineStyle);
        strokePts(primaryHitPts, ind.secondaryColor ?? '#1795FF', Math.max(1, lw - 0.5), 'dashed');
        strokePts(lower, ind.color, lw, ind.lineStyle);
        break;
      }

      case 'envelopes': {
        const dev = (ind.multiplier ?? 0.1) / 100;
        const sma = calcSmaArray(sliceCloses, ind.period);
        const upper: Array<{ x: number; y: number }> = [];
        const lower: Array<{ x: number; y: number }> = [];
        for (let i = baseVisOffset; i < sliceCandles.length; i++) {
          const m = sma[i];
          if (m !== null) {
            primaryHitPts.push(toPt(i, m));
            upper.push(toPt(i, m * (1 + dev)));
            lower.push(toPt(i, m * (1 - dev)));
          }
        }
        strokePts(upper, ind.color, lw, ind.lineStyle);
        strokePts(lower, ind.secondaryColor ?? '#EA5E18', lw, ind.lineStyle);
        break;
      }

      case 'alligator': {
        const median = sliceCandles.map((c) => (c.high + c.low) / 2);
        const jaw = calcSmaArray(median, ind.period);
        const teeth = calcSmaArray(median, ind.period2 ?? 8);
        const lips = calcSmaArray(median, ind.period3 ?? 5);
        const jawPts: Array<{ x: number; y: number }> = [];
        const teethPts: Array<{ x: number; y: number }> = [];
        for (let i = baseVisOffset; i < sliceCandles.length; i++) {
          if (jaw[i] !== null) jawPts.push(toPt(i, jaw[i]!));
          if (teeth[i] !== null) teethPts.push(toPt(i, teeth[i]!));
          if (lips[i] !== null) primaryHitPts.push(toPt(i, lips[i]!));
        }
        strokePts(jawPts, ind.color, lw, ind.lineStyle);
        strokePts(teethPts, ind.secondaryColor ?? '#D7463F', lw, ind.lineStyle);
        strokePts(primaryHitPts, ind.tertiaryColor ?? '#26CA00', lw, ind.lineStyle);
        break;
      }

      case 'fractal': {
        const half = Math.max(2, Math.floor(ind.period / 2));
        ctx.save();
        for (let i = Math.max(half, baseVisOffset); i < sliceCandles.length - half; i++) {
          const c = sliceCandles[i];
          let isUp = true;
          let isDown = true;
          for (let j = 1; j <= half; j++) {
            if (sliceCandles[i - j].high >= c.high || sliceCandles[i + j].high >= c.high) isUp = false;
            if (sliceCandles[i - j].low <= c.low || sliceCandles[i + j].low <= c.low) isDown = false;
          }
          const cx = timeToX(c.time + bOffsetMs);
          if (isUp) {
            const cy = priceToY(c.high + pOffset) - 8;
            primaryHitPts.push({ x: cx, y: cy });
            ctx.fillStyle = ind.color;
            ctx.beginPath();
            ctx.moveTo(cx, cy - 5);
            ctx.lineTo(cx - 4, cy + 2);
            ctx.lineTo(cx + 4, cy + 2);
            ctx.closePath();
            ctx.fill();
          }
          if (isDown) {
            const cy = priceToY(c.low + pOffset) + 8;
            primaryHitPts.push({ x: cx, y: cy });
            ctx.fillStyle = ind.secondaryColor ?? '#DC58C8';
            ctx.beginPath();
            ctx.moveTo(cx, cy + 5);
            ctx.lineTo(cx - 4, cy - 2);
            ctx.lineTo(cx + 4, cy - 2);
            ctx.closePath();
            ctx.fill();
          }
        }
        ctx.restore();
        break;
      }

      case 'ichimoku_cloud': {
        const p1 = ind.period;
        const p2 = ind.period2 ?? 26;
        const p3 = ind.period3 ?? 52;
        const midHighLow = (idx: number, len: number) => {
          const st = Math.max(0, idx - len + 1);
          let hi = -Infinity;
          let lo = Infinity;
          for (let j = st; j <= idx; j++) {
            if (sliceCandles[j].high > hi) hi = sliceCandles[j].high;
            if (sliceCandles[j].low < lo) lo = sliceCandles[j].low;
          }
          return (hi + lo) / 2;
        };
        const kijunPts: Array<{ x: number; y: number }> = [];
        const spanA: Array<{ x: number; y: number }> = [];
        const spanB: Array<{ x: number; y: number }> = [];
        for (let i = baseVisOffset; i < sliceCandles.length; i++) {
          const tVal = midHighLow(i, p1);
          const kVal = midHighLow(i, p2);
          const bVal = midHighLow(i, p3);
          primaryHitPts.push(toPt(i, tVal));
          kijunPts.push(toPt(i, kVal));
          spanA.push(toPt(i, (tVal + kVal) / 2));
          spanB.push(toPt(i, bVal));
        }
        if (spanA.length > 1) {
          ctx.save();
          ctx.fillStyle = ind.tertiaryColor ?? '#26CA00';
          ctx.globalAlpha = 0.1;
          ctx.beginPath();
          spanA.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
          for (let k = spanB.length - 1; k >= 0; k--) ctx.lineTo(spanB[k].x, spanB[k].y);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        strokePts(primaryHitPts, ind.color, lw, ind.lineStyle);
        strokePts(kijunPts, ind.secondaryColor ?? '#D7463F', lw, ind.lineStyle);
        strokePts(spanA, ind.tertiaryColor ?? '#26CA00', 1, 'dashed');
        break;
      }

      case 'keltner_channel': {
        const ema = calcEmaArray(sliceCloses, ind.period);
        const atr = calcAtrArray(sliceCandles, ind.period);
        const mult = ind.multiplier ?? 1.5;
        const upper: Array<{ x: number; y: number }> = [];
        const lower: Array<{ x: number; y: number }> = [];
        for (let i = baseVisOffset; i < sliceCandles.length; i++) {
          if (ema[i] !== null && atr[i] !== null) {
            primaryHitPts.push(toPt(i, ema[i]!));
            upper.push(toPt(i, ema[i]! + atr[i]! * mult));
            lower.push(toPt(i, ema[i]! - atr[i]! * mult));
          }
        }
        strokePts(upper, ind.color, lw, ind.lineStyle);
        strokePts(primaryHitPts, ind.secondaryColor ?? '#1ED4B5', Math.max(1, lw - 0.5), 'dashed');
        strokePts(lower, ind.color, lw, ind.lineStyle);
        break;
      }

      case 'donchian_channel': {
        const p = Math.max(2, ind.period);
        const upper: Array<{ x: number; y: number }> = [];
        const lower: Array<{ x: number; y: number }> = [];
        for (let i = Math.max(p - 1, baseVisOffset); i < sliceCandles.length; i++) {
          let hi = -Infinity;
          let lo = Infinity;
          for (let j = 0; j < p; j++) {
            if (sliceCandles[i - j].high > hi) hi = sliceCandles[i - j].high;
            if (sliceCandles[i - j].low < lo) lo = sliceCandles[i - j].low;
          }
          upper.push(toPt(i, hi));
          lower.push(toPt(i, lo));
          primaryHitPts.push(toPt(i, (hi + lo) / 2));
        }
        strokePts(upper, ind.color, lw, ind.lineStyle);
        strokePts(primaryHitPts, ind.secondaryColor ?? '#1795FF', Math.max(1, lw - 0.5), 'dashed');
        strokePts(lower, ind.color, lw, ind.lineStyle);
        break;
      }

      case 'supertrend': {
        const atr = calcAtrArray(sliceCandles, ind.period);
        const mult = ind.multiplier ?? 3;
        let dir = 1;
        let prevStop = sliceCloses[0] ?? 0;
        ctx.save();
        ctx.lineWidth = lw;
        for (let i = 1; i < sliceCandles.length; i++) {
          const a = atr[i] ?? (sliceCandles[i].high - sliceCandles[i].low);
          const hl2 = (sliceCandles[i].high + sliceCandles[i].low) / 2;
          const upBand = hl2 - mult * a;
          const dnBand = hl2 + mult * a;
          let stop = dir === 1 ? Math.max(upBand, prevStop) : Math.min(dnBand, prevStop);
          if (sliceCandles[i].close < stop) {
            dir = -1;
            stop = dnBand;
          } else if (sliceCandles[i].close > stop) {
            dir = 1;
            stop = upBand;
          }
          if (i >= baseVisOffset) {
            const ptPrev = toPt(i - 1, prevStop);
            const ptCur = toPt(i, stop);
            primaryHitPts.push(ptCur);
            ctx.strokeStyle = dir === 1 ? ind.color : ind.secondaryColor ?? '#D7463F';
            ctx.beginPath();
            ctx.moveTo(ptPrev.x, ptPrev.y);
            ctx.lineTo(ptCur.x, ptCur.y);
            ctx.stroke();
          }
          prevStop = stop;
        }
        ctx.restore();
        break;
      }

      case 'parabolic_sar': {
        const accelStep = ind.multiplier ?? 0.02;
        const maxAccel = Math.max(0.1, (ind.period || 10) * 0.02);
        let bull = true;
        let sar = sliceCandles[0]?.low ?? 0;
        let ep = sliceCandles[0]?.high ?? 0;
        let af = accelStep;
        ctx.save();
        ctx.fillStyle = ind.color;
        for (let i = 1; i < sliceCandles.length; i++) {
          const c = sliceCandles[i];
          sar = sar + af * (ep - sar);
          if (bull) {
            if (c.low < sar) {
              bull = false;
              sar = ep;
              ep = c.low;
              af = accelStep;
            } else if (c.high > ep) {
              ep = c.high;
              af = Math.min(maxAccel, af + accelStep);
            }
          } else {
            if (c.high > sar) {
              bull = true;
              sar = ep;
              ep = c.high;
              af = accelStep;
            } else if (c.low < ep) {
              ep = c.low;
              af = Math.min(maxAccel, af + accelStep);
            }
          }
          if (i >= baseVisOffset) {
            const pt = toPt(i, sar);
            primaryHitPts.push(pt);
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, Math.max(2, lw + 0.5), 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
        break;
      }

      case 'zig_zag': {
        const depth = Math.max(3, ind.period);
        for (let i = baseVisOffset; i < sliceCandles.length; i++) {
          const st = Math.max(0, i - depth);
          const ed = Math.min(sliceCandles.length - 1, i + depth);
          let isMax = true;
          let isMin = true;
          for (let j = st; j <= ed; j++) {
            if (sliceCandles[j].high > sliceCandles[i].high) isMax = false;
            if (sliceCandles[j].low < sliceCandles[i].low) isMin = false;
          }
          if (isMax) primaryHitPts.push(toPt(i, sliceCandles[i].high));
          else if (isMin) primaryHitPts.push(toPt(i, sliceCandles[i].low));
        }
        if (sliceCandles.length > 1) {
          const last = sliceCandles[sliceCandles.length - 1];
          primaryHitPts.push(toPt(sliceCandles.length - 1, last.close));
        }
        strokePts(primaryHitPts, ind.color, lw, ind.lineStyle);
        break;
      }
    }

    if (primaryHitPts.length > 0) {
      hitCollector.push({
        id: ind.id,
        category: 'trend',
        points: primaryHitPts,
      });

      if (isSel) {
        const anchor = primaryHitPts[Math.floor(primaryHitPts.length * 0.6)];
        ctx.save();
        ctx.beginPath();
        ctx.arc(anchor.x, anchor.y, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = ind.color;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();
        ctx.restore();
      }
    }
  }
}

export function renderOscillatorPane(
  ctx: CanvasRenderingContext2D,
  indicators: ChartIndicator[],
  selectedId: string | null,
  allCandles: Candle[],
  visStartIdx: number,
  visEndIdx: number,
  timeToX: (t: number) => number,
  width: number,
  paneTop: number,
  paneHeight: number,
  ivMs: number,
  isLightTheme: boolean,
  hitCollector: IndicatorHitSeries[]
) {
  const oscList = indicators.filter((x) => x.category === 'oscillator' && x.visible);
  if (oscList.length === 0 || allCandles.length === 0) return;

  ctx.save();
  ctx.fillStyle = isLightTheme ? '#EFF3F9' : '#181B28';
  ctx.fillRect(0, paneTop, width, paneHeight);

  // Draggable Top Divider
  ctx.strokeStyle = isLightTheme ? 'rgba(28,31,45,0.22)' : 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, paneTop);
  ctx.lineTo(width, paneTop);
  ctx.stroke();

  // Subtle center drag grip handle on divider
  ctx.fillStyle = isLightTheme ? '#8E96B0' : '#4E5670';
  drawRoundedBox(ctx, width / 2 - 22, paneTop - 2, 44, 4, 2);
  ctx.fill();

  const startWarm = Math.max(0, visStartIdx - 120);
  const slice = allCandles.slice(startWarm, visEndIdx + 1);
  const closes = slice.map((c) => c.close);
  const baseVisOffset = Math.max(0, visStartIdx - startWarm);

  ctx.beginPath();
  ctx.rect(0, paneTop + 1, width, paneHeight - 1);
  ctx.clip();

  const innerTop = paneTop + 14;
  const innerH = Math.max(24, paneHeight - 28);

  for (const ind of oscList) {
    const lw = Math.max(1, Math.min(5, ind.lineWidth || 2));
    const bOffsetMs = (ind.barOffset ?? 0) * ivMs;
    const pShiftPx = ind.priceOffset ?? 0;
    let minV = 0;
    let maxV = 100;
    const line1: Array<number | null> = new Array(slice.length).fill(null);
    const line2: Array<number | null> = new Array(slice.length).fill(null);
    const histBars: Array<number | null> = new Array(slice.length).fill(null);

    if (ind.type === 'rsi') {
      const p = Math.max(2, ind.period);
      minV = 0;
      maxV = 100;
      let avgGain = 0;
      let avgLoss = 0;
      for (let i = 1; i < closes.length; i++) {
        const diff = closes[i] - closes[i - 1];
        const g = diff > 0 ? diff : 0;
        const l = diff < 0 ? -diff : 0;
        if (i <= p) {
          avgGain += g / p;
          avgLoss += l / p;
        } else {
          avgGain = (avgGain * (p - 1) + g) / p;
          avgLoss = (avgLoss * (p - 1) + l) / p;
        }
        if (i >= p) {
          const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
          line1[i] = 100 - 100 / (1 + rs);
        }
      }
    } else if (ind.type === 'macd') {
      const fast = calcEmaArray(closes, ind.period);
      const slow = calcEmaArray(closes, ind.period2 ?? 26);
      const macdRaw: number[] = [];
      for (let i = 0; i < closes.length; i++) {
        const m = fast[i] !== null && slow[i] !== null ? fast[i]! - slow[i]! : 0;
        macdRaw.push(m);
        if (fast[i] !== null && slow[i] !== null) line1[i] = m;
      }
      const sig = calcEmaArray(macdRaw, ind.period3 ?? 9);
      for (let i = 0; i < closes.length; i++) {
        if (sig[i] !== null && line1[i] !== null) {
          line2[i] = sig[i];
          histBars[i] = line1[i]! - sig[i]!;
        }
      }
      minV = Infinity;
      maxV = -Infinity;
      for (let i = baseVisOffset; i < closes.length; i++) {
        for (const v of [line1[i], line2[i], histBars[i]]) {
          if (v !== null) {
            minV = Math.min(minV, v);
            maxV = Math.max(maxV, v);
          }
        }
      }
      if (!Number.isFinite(minV) || minV === maxV) {
        minV = -1;
        maxV = 1;
      }
    } else if (ind.type === 'awesome_oscillator') {
      const mid = slice.map((c) => (c.high + c.low) / 2);
      const sFast = calcSmaArray(mid, ind.period);
      const sSlow = calcSmaArray(mid, ind.period2 ?? 34);
      minV = Infinity;
      maxV = -Infinity;
      for (let i = 0; i < slice.length; i++) {
        if (sFast[i] !== null && sSlow[i] !== null) {
          histBars[i] = sFast[i]! - sSlow[i]!;
          if (i >= baseVisOffset) {
            minV = Math.min(minV, histBars[i]!);
            maxV = Math.max(maxV, histBars[i]!);
          }
        }
      }
      if (!Number.isFinite(minV) || minV === maxV) {
        minV = -1;
        maxV = 1;
      }
    } else if (ind.type === 'bears_power' || ind.type === 'bulls_power') {
      const ema = calcEmaArray(closes, ind.period);
      minV = Infinity;
      maxV = -Infinity;
      for (let i = 0; i < slice.length; i++) {
        if (ema[i] !== null) {
          const val = ind.type === 'bulls_power' ? slice[i].high - ema[i]! : slice[i].low - ema[i]!;
          histBars[i] = val;
          line1[i] = val;
          if (i >= baseVisOffset) {
            minV = Math.min(minV, val);
            maxV = Math.max(maxV, val);
          }
        }
      }
      if (!Number.isFinite(minV) || minV === maxV) {
        minV = -1;
        maxV = 1;
      }
    } else if (ind.type === 'aroon') {
      const p = Math.max(2, ind.period);
      minV = 0;
      maxV = 100;
      for (let i = p; i < slice.length; i++) {
        let hiIdx = i;
        let loIdx = i;
        for (let j = i - p; j <= i; j++) {
          if (slice[j].high >= slice[hiIdx].high) hiIdx = j;
          if (slice[j].low <= slice[loIdx].low) loIdx = j;
        }
        line1[i] = ((p - (i - hiIdx)) / p) * 100;
        line2[i] = ((p - (i - loIdx)) / p) * 100;
      }
    } else if (ind.type === 'cci') {
      const p = Math.max(2, ind.period);
      const tp = slice.map((c) => (c.high + c.low + c.close) / 3);
      const sma = calcSmaArray(tp, p);
      minV = -220;
      maxV = 220;
      for (let i = p - 1; i < slice.length; i++) {
        const m = sma[i]!;
        let md = 0;
        for (let j = 0; j < p; j++) md += Math.abs(tp[i - j] - m);
        md /= p;
        line1[i] = md === 0 ? 0 : (tp[i] - m) / (0.015 * md);
      }
    } else if (ind.type === 'demarker') {
      const p = Math.max(2, ind.period);
      minV = 0;
      maxV = 1;
      const deMax = new Array(slice.length).fill(0);
      const deMin = new Array(slice.length).fill(0);
      for (let i = 1; i < slice.length; i++) {
        deMax[i] = Math.max(0, slice[i].high - slice[i - 1].high);
        deMin[i] = Math.max(0, slice[i - 1].low - slice[i].low);
      }
      const sMax = calcSmaArray(deMax, p);
      const sMin = calcSmaArray(deMin, p);
      for (let i = p; i < slice.length; i++) {
        const denom = (sMax[i] ?? 0) + (sMin[i] ?? 0);
        line1[i] = denom === 0 ? 0.5 : (sMax[i] ?? 0) / denom;
      }
    } else if (ind.type === 'atr') {
      const atr = calcAtrArray(slice, ind.period);
      minV = Infinity;
      maxV = -Infinity;
      for (let i = 0; i < slice.length; i++) {
        line1[i] = atr[i];
        if (i >= baseVisOffset && atr[i] !== null) {
          minV = Math.min(minV, atr[i]!);
          maxV = Math.max(maxV, atr[i]!);
        }
      }
      if (!Number.isFinite(minV) || minV === maxV) {
        minV = 0;
        maxV = 1;
      }
    } else if (ind.type === 'momentum') {
      const p = Math.max(1, ind.period);
      minV = Infinity;
      maxV = -Infinity;
      for (let i = p; i < slice.length; i++) {
        const v = slice[i - p].close !== 0 ? (slice[i].close / slice[i - p].close) * 100 : 100;
        line1[i] = v;
        if (i >= baseVisOffset) {
          minV = Math.min(minV, v);
          maxV = Math.max(maxV, v);
        }
      }
      if (!Number.isFinite(minV) || minV === maxV) {
        minV = 99;
        maxV = 101;
      }
    } else {
      const p = Math.max(2, ind.period);
      minV = 0;
      maxV = 100;
      const atr = calcAtrArray(slice, p);
      for (let i = 1; i < slice.length; i++) {
        const up = slice[i].high - slice[i - 1].high;
        const dn = slice[i - 1].low - slice[i].low;
        const a = atr[i] || 1e-6;
        const pDi = Math.min(100, Math.max(0, ((up > dn && up > 0 ? up : 0) / a) * 50));
        const mDi = Math.min(100, Math.max(0, ((dn > up && dn > 0 ? dn : 0) / a) * 50));
        line2[i] = pDi;
        line1[i] = (pDi + mDi) > 0 ? Math.min(100, Math.abs(pDi - mDi) / (pDi + mDi) * 100) : 25;
      }
    }

    const span = Math.max(1e-8, maxV - minV);
    const valToY = (v: number) =>
      innerTop + ((maxV - v) / span) * innerH + pShiftPx;

    if (ind.levelHigh !== undefined || ind.levelLow !== undefined) {
      ctx.save();
      ctx.strokeStyle = isLightTheme ? 'rgba(28,31,45,0.22)' : 'rgba(255,255,255,0.16)';
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1;
      if (ind.levelHigh !== undefined) {
        const ly = valToY(ind.levelHigh);
        ctx.beginPath();
        ctx.moveTo(0, ly);
        ctx.lineTo(width, ly);
        ctx.stroke();
      }
      if (ind.levelLow !== undefined) {
        const ly = valToY(ind.levelLow);
        ctx.beginPath();
        ctx.moveTo(0, ly);
        ctx.lineTo(width, ly);
        ctx.stroke();
      }
      ctx.restore();
    }

    const zeroY = valToY(Math.max(minV, Math.min(maxV, 0)));
    for (let i = baseVisOffset; i < slice.length; i++) {
      const hv = histBars[i];
      if (hv === null) continue;
      const bx = timeToX(slice[i].time + bOffsetMs);
      const by = valToY(hv);
      ctx.fillStyle = hv >= 0 ? ind.color : ind.secondaryColor ?? '#D7463F';
      ctx.globalAlpha = 0.65;
      ctx.fillRect(bx - 3, Math.min(by, zeroY), 6, Math.max(1.5, Math.abs(by - zeroY)));
      ctx.globalAlpha = 1;
    }

    const pts1: Array<{ x: number; y: number }> = [];
    const pts2: Array<{ x: number; y: number }> = [];
    for (let i = baseVisOffset; i < slice.length; i++) {
      const x = timeToX(slice[i].time + bOffsetMs);
      if (line1[i] !== null) pts1.push({ x, y: valToY(line1[i]!) });
      if (line2[i] !== null) pts2.push({ x, y: valToY(line2[i]!) });
    }

    if (pts2.length > 1) {
      ctx.save();
      ctx.strokeStyle = ind.secondaryColor ?? '#EA5E18';
      ctx.lineWidth = Math.max(1, lw - 0.5);
      ctx.beginPath();
      pts2.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();
      ctx.restore();
    }
    if (pts1.length > 1) {
      ctx.save();
      ctx.strokeStyle = ind.color;
      ctx.lineWidth = lw;
      applyLineDash(ctx, ind.lineStyle, lw);
      ctx.beginPath();
      pts1.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();
      ctx.restore();
    }

    const collectPts = pts1.length > 0 ? pts1 : [];
    if (collectPts.length === 0) {
      for (let i = baseVisOffset; i < slice.length; i++) {
        if (histBars[i] !== null) {
          collectPts.push({ x: timeToX(slice[i].time + bOffsetMs), y: valToY(histBars[i]!) });
        }
      }
    }

    hitCollector.push({
      id: ind.id,
      category: 'oscillator',
      points: collectPts,
      paneTop,
      paneBottom: paneTop + paneHeight,
    });

    if (ind.id === selectedId && collectPts.length > 0) {
      const anchor = collectPts[Math.floor(collectPts.length * 0.6)];
      ctx.save();
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = ind.color;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.font = '600 10px "JetBrains Mono", monospace';
  ctx.fillStyle = isLightTheme ? '#4A546E' : '#9AA3BD';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(
    oscList.map((o) => `${o.name} (${o.period})`).join(' · '),
    12,
    paneTop + 6
  );

  ctx.restore();
}

export function hitTestIndicators(
  seriesList: IndicatorHitSeries[],
  mx: number,
  my: number
): string | null {
  for (let sIdx = seriesList.length - 1; sIdx >= 0; sIdx--) {
    const ser = seriesList[sIdx];
    for (let i = 0; i < ser.points.length; i++) {
      const pt = ser.points[i];
      if (Math.hypot(mx - pt.x, my - pt.y) <= 13) {
        return ser.id;
      }
    }
    if (
      ser.category === 'oscillator' &&
      ser.paneTop !== undefined &&
      ser.paneBottom !== undefined &&
      my >= ser.paneTop + 4 &&
      my <= ser.paneBottom
    ) {
      return ser.id;
    }
  }
  return null;
}
