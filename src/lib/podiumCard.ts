import type { RankingEntry, RankingSlotFilter } from '../types';
import { getCharacterMeta } from './characters';
import { RANKING_SLOT_OPTIONS } from './ranking';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawPlayerBox(
  ctx: CanvasRenderingContext2D,
  entry: RankingEntry,
  x: number,
  y: number,
  w: number,
  h: number,
  badgeBg: string,
  badgeText: string,
  rankLabel: string
) {
  drawRoundedRect(ctx, x, y, w, h, Math.round(h * 0.1));
  ctx.fillStyle = 'rgba(255, 253, 250, 0.96)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(221, 193, 179, 0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Badge de posição
  const badgeW = Math.round(w * 0.36);
  const badgeH = Math.round(h * 0.22);
  drawRoundedRect(ctx, x + 16, y + 14, badgeW, badgeH, badgeH / 2);
  ctx.fillStyle = badgeBg;
  ctx.fill();

  ctx.fillStyle = badgeText;
  ctx.font = `bold ${Math.round(h * 0.12)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(rankLabel, x + 26, y + 14 + Math.round(badgeH * 0.68));

  // Pontuação no canto direito
  const ptsText = `${entry.totalPoints.toLocaleString('pt-BR')} pts`;
  ctx.fillStyle = '#0A46C6';
  ctx.font = `bold ${Math.round(h * 0.145)}px "JetBrains Mono", monospace`;
  const ptsWidth = ctx.measureText(ptsText).width;
  ctx.fillText(ptsText, x + w - ptsWidth - 16, y + 14 + Math.round(badgeH * 0.72));

  // Nome do Piloto + Personagem
  const charMeta = getCharacterMeta(entry.favoriteCharacter);
  ctx.fillStyle = '#1E293B';
  ctx.font = `bold ${Math.round(h * 0.175)}px "Chakra Petch", sans-serif`;
  const displayName = `${charMeta ? `${charMeta.emoji} ` : ''}${entry.playerName}`.slice(0, 20);
  ctx.fillText(displayName, x + 16, y + Math.round(h * 0.65));

  ctx.fillStyle = '#64748B';
  ctx.font = `600 ${Math.round(h * 0.12)}px "Plus Jakarta Sans", sans-serif`;
  const subText = charMeta
    ? `${charMeta.name} · ${entry.racesPlayed} ${entry.racesPlayed === 1 ? 'corrida' : 'corridas'}`
    : `${entry.racesPlayed} ${entry.racesPlayed === 1 ? 'corrida' : 'corridas'}`;
  ctx.fillText(subText, x + 16, y + Math.round(h * 0.84));
}

export async function downloadPodiumCardPng(
  mode: 'weekly' | 'monthly',
  slotFilter: RankingSlotFilter,
  periodLabel: string,
  ranking: RankingEntry[]
): Promise<void> {
  if (ranking.length === 0) return;

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
  const imgSrc = isMobile
    ? '/images/podio-celular.jpg'
    : mode === 'weekly'
      ? '/images/podio-semanal.jpg'
      : '/images/podio-mensal.jpg';

  const bg = await loadImage(imgSrc);
  const width = isMobile ? 720 : 1280;
  const height = isMobile ? 1280 : 720;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  if (bg) {
    ctx.drawImage(bg, 0, 0, width, height);
  } else {
    ctx.fillStyle = '#090D16';
    ctx.fillRect(0, 0, width, height);
  }

  const slotLabel =
    RANKING_SLOT_OPTIONS.find((opt) => opt.id === slotFilter)?.label ?? 'Geral';
  const modeLabel = mode === 'weekly' ? 'Ranking Semanal' : 'Ranking Mensal';

  const p1 = ranking[0];
  const p2 = ranking[1];
  const p3 = ranking[2];

  if (isMobile) {
    // Pílula do período/horário no topo
    drawRoundedRect(ctx, 130, 175, 460, 46, 23);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.fill();
    ctx.fillStyle = '#1E293B';
    ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
    const pillTxt = `${modeLabel} · ${slotLabel} (${periodLabel})`;
    const tw = ctx.measureText(pillTxt).width;
    ctx.fillText(pillTxt, (width - tw) / 2, 205);

    if (p1) drawPlayerBox(ctx, p1, 185, 398, 350, 148, '#FEF3C7', '#92400E', '1º Lugar');
    if (p2) drawPlayerBox(ctx, p2, 26, 622, 310, 134, '#E2E8F0', '#334155', '2º Lugar');
    if (p3) drawPlayerBox(ctx, p3, 384, 650, 310, 134, '#FFEDD5', '#9A3412', '3º Lugar');
  } else {
    // Cards Desktop (1280x720) sobre as caixas do Stitch
    if (p1) drawPlayerBox(ctx, p1, 470, 200, 340, 148, '#FEF3C7', '#92400E', '1º Lugar');
    if (p2) drawPlayerBox(ctx, p2, 176, 305, 305, 136, '#E2E8F0', '#334155', '2º Lugar');
    if (p3) drawPlayerBox(ctx, p3, 798, 350, 305, 136, '#FFEDD5', '#9A3412', '3º Lugar');

    // Pílula inferior com período e horário reais
    drawRoundedRect(ctx, 390, 658, 500, 44, 22);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.fill();
    ctx.fillStyle = '#1E293B';
    ctx.font = 'bold 19px "Plus Jakarta Sans", sans-serif';
    const bottomTxt = `${modeLabel} · ${slotLabel} · ${periodLabel}`;
    const bw = ctx.measureText(bottomTxt).width;
    ctx.fillText(bottomTxt, (width - bw) / 2, 686);
  }

  const link = document.createElement('a');
  link.download = `podio-mk8-${mode}-${slotFilter === 'all' ? 'geral' : slotFilter.replace(':', '')}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
