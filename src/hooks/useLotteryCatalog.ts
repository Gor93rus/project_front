import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { getLotteryMeta } from '../data/lotteries';

export interface CatalogGame {
  id: string;
  slug: string;
  name: string;
  accentColor: string;
  jackpot: string;
  ticketPrice: string;
  drawNumber: string;
  drawAt: number | null;
}

// Принимаем числа Prisma и строковые денежные значения; никаких демо-подстановок.
export function catalogAmount(value: unknown): string {
  if (typeof value !== 'number' && typeof value !== 'string') return '—';
  const text = String(value).trim();
  // Строковые decimal не округляем через Number (особенно суммы больше 2^53).
  if (typeof value === 'string') return /^\d+(\.\d+)?$/.test(text) ? text : '—';
  return text && Number.isFinite(Number(text)) && Number(text) >= 0
    ? Number(text).toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 20 }) : '—';
}

export function catalogCountdown(drawAt: number | null, now: number): string {
  if (drawAt === null || drawAt <= now) return '—';
  const seconds = Math.ceil((drawAt - now) / 1000);
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => String(value).padStart(2, '0')).join(':');
}

export function useLotteryCatalog() {
  const [games, setGames] = useState<CatalogGame[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    // Один таймер на весь каталог, а не отдельный на каждую карточку.
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let pending = false;
    let activeController: AbortController | null = null;
    const load = async () => {
      if (pending) return;
      pending = true;
      const controller = new AbortController();
      activeController = controller;
      const timeout = window.setTimeout(() => controller.abort(), 15000);
      try {
        const [list, draws] = await Promise.allSettled([
          api.getCatalogList(controller.signal), api.getCatalogDraws(controller.signal),
        ]);
        if (cancelled) return;
        if (list.status !== 'fulfilled' || !list.value.success || !Array.isArray(list.value.lotteries)) {
          setGames([]);
          setError('Catalog unavailable. Please retry.');
          return;
        }
        const validDraws = draws.status === 'fulfilled' && draws.value.success && Array.isArray(draws.value.draws);
        const bySlug = new Map(validDraws && draws.status === 'fulfilled'
          ? draws.value.draws.map(item => [item.lottery.slug, item]) : []);
        setGames(list.value.lotteries.filter(item => item.active).map(item => {
          const current = bySlug.get(item.slug);
          const drawAt = current ? Date.parse(current.draw.drawTime) : NaN;
          return {
            id: item.id, slug: item.slug, name: item.name,
            accentColor: getLotteryMeta(item.slug)?.accentColor ?? '#0A7CFF',
            // list.jackpot — legacy; backend считает baseJackpot + currentJackpot в draws/current.
            jackpot: catalogAmount(current?.lottery.jackpot),
            ticketPrice: catalogAmount(item.ticketPrice),
            drawNumber: current && Number.isInteger(current.draw.drawNumber) ? String(current.draw.drawNumber) : '—',
            drawAt: Number.isFinite(drawAt) ? drawAt : null,
          };
        }));
        setError(validDraws ? null : 'Draw data unavailable. Ticket prices are available; please retry.');
      } finally {
        window.clearTimeout(timeout);
        pending = false;
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    // Обновление расписания после перехода тиража и возврата на вкладку.
    const refresh = window.setInterval(() => { void load(); }, 30000);
    const visible = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', visible);
    return () => {
      cancelled = true;
      activeController?.abort();
      window.clearInterval(refresh);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [revision]);

  return { games, loading, error, now, retry: () => { setLoading(true); setRevision(value => value + 1); } };
}