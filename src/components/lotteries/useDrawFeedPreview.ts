import { useEffect, useState } from 'react';

const API = 'https://lottery-backend-gm4j.onrender.com/api';
const REFRESH_MS = 30_000;

type Draw = {
  number: number; tickets: number; at: number; closeAt: number;
  status: 'open' | 'scheduled' | 'locked'; locked: boolean; jackpot: string;
};
type Snapshot = { prices: Map<string, string>; draws: Map<string, Draw>; receivedAt: number };
type Row = Record<string, unknown>;
export type DrawFeedCard = { price?: string; draw?: Draw; status: string; countdown?: string; canPlay: boolean };

function row(value: unknown): Row {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid response row');
  return value as Row;
}

function amount(value: unknown) {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return String(value);
  if (typeof value === 'string' && /^\d+(\.\d+)?$/.test(value)) return value;
  throw new Error('Invalid amount');
}

async function getRows(path: string, key: string, signal: AbortSignal): Promise<unknown[]> {
  const response = await fetch(`${API}/${path}`, { signal, cache: 'no-store', credentials: 'omit' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = row(await response.json());
  if (data.success !== true || !Array.isArray(data[key])) throw new Error('Invalid response');
  return data[key];
}

async function loadSnapshot(signal: AbortSignal): Promise<Snapshot> {
  const [listed, current] = await Promise.all([
    getRows('lottery/list', 'lotteries', signal), getRows('draws/current', 'draws', signal),
  ]);
  const prices = new Map<string, string>();
  const draws = new Map<string, Draw>();
  for (const entry of listed) {
    const { slug, active, ticketPrice } = row(entry);
    if (typeof slug === 'string' && active === true) prices.set(slug, amount(ticketPrice));
  }
  for (const entry of current) {
    const { lottery, draw } = row(entry);
    const { slug, jackpot } = row(lottery);
    if (typeof slug !== 'string' || !prices.has(slug)) continue;
    const { id, drawTime, salesCloseAt, status, isLocked, totalTickets, drawNumber } = row(draw);
    const at = typeof drawTime === 'string' ? Date.parse(drawTime) : NaN;
    const closeAt = typeof salesCloseAt === 'string' ? Date.parse(salesCloseAt) : NaN;
    if (typeof id !== 'string' || !id || !Number.isFinite(at) || !Number.isFinite(closeAt) ||
        typeof totalTickets !== 'number' || !Number.isSafeInteger(totalTickets) || totalTickets < 0 ||
        typeof drawNumber !== 'number' || !Number.isSafeInteger(drawNumber) || drawNumber < 0 ||
        typeof isLocked !== 'boolean' || (status !== 'open' && status !== 'scheduled' && status !== 'locked') ||
        draws.has(slug)) throw new Error('Invalid draw');
    draws.set(slug, { number: drawNumber, tickets: totalTickets, at, closeAt, status, locked: isLocked, jackpot: amount(jackpot) });
  }
  return { prices, draws, receivedAt: Date.now() };
}

export function drawFeedCard(snapshot: Snapshot | null, error: boolean, now: number, slug: string): DrawFeedCard {
  if (error || (snapshot && now - snapshot.receivedAt >= 45_000)) return { status: 'Draw data unavailable', canPlay: false };
  if (!snapshot) return { status: 'Checking draw…', canPlay: false };
  const price = snapshot.prices.get(slug);
  if (price === undefined) return { status: 'Game unavailable', canPlay: false };
  const draw = snapshot.draws.get(slug);
  if (!draw || draw.at <= now) return { price, status: 'No upcoming draw', canPlay: false };
  const closed = draw.locked || draw.status === 'locked' || draw.closeAt <= now;
  if (closed || draw.status === 'scheduled') return { price, draw, status: closed ? 'Sales closed' : 'Scheduled', canPlay: false };
  const seconds = Math.ceil((draw.at - now) / 1000);
  const minutes = String(Math.floor(seconds / 60) % 60).padStart(2, '0');
  const secs = String(seconds % 60).padStart(2, '0');
  const hours = Math.floor(seconds / 3600);
  const countdown = hours ? `${hours}:${minutes}:${secs}` : `${minutes}:${secs}`;
  return { price, draw, status: 'Draw in', countdown, canPlay: true };
}

export function useDrawFeedPreview(enabled: boolean) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [error, setError] = useState(false);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!enabled) return;
    let disposed = false;
    let active: AbortController | null = null;
    let boundary: number | undefined;

    async function refresh() {
      if (disposed || active || document.hidden) return;
      const controller = new AbortController();
      active = controller;
      const timeout = window.setTimeout(() => controller.abort(), 12000);
      try {
        const fresh = await loadSnapshot(controller.signal);
        if (disposed || active !== controller) return;
        const time = Date.now();
        setNow(time);
        setSnapshot(fresh);
        setError(false);
        window.clearTimeout(boundary);
        const nextBoundary = Math.min(...Array.from(fresh.draws.values())
          .flatMap(draw => [draw.at, draw.closeAt]).filter(deadline => deadline > time));
        if (nextBoundary - time < REFRESH_MS) boundary = window.setTimeout(() => {
          setNow(Date.now());
          void refresh();
        }, nextBoundary - time);
      } catch {
        if (!disposed && active === controller) setError(true);
      } finally {
        window.clearTimeout(timeout);
        controller.abort();
        if (active === controller) active = null;
      }
    }
    const visibility = () => {
      // Do not show the previous snapshot as current on return from a hidden tab.
      setSnapshot(null);
      setError(false);
      setNow(Date.now());
      window.clearTimeout(boundary);
      active?.abort();
      active = null;
      void refresh();
    };
    setSnapshot(null);
    setError(false);
    queueMicrotask(() => { void refresh(); });
    const poll = window.setInterval(() => { void refresh(); }, REFRESH_MS);
    const clock = window.setInterval(() => { if (!document.hidden) setNow(Date.now()); }, 1000);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      disposed = true;
      active?.abort();
      window.clearTimeout(boundary);
      window.clearInterval(poll);
      window.clearInterval(clock);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [enabled]);
  return { snapshot, error, now };
}
