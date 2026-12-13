import { useEffect, useState } from 'react';
import { api } from '../lib/api';

type Draw = { number: number; jackpot: string; currency: 'TON' | 'USDT' | null;
  closesAt: number; drawsAt: number; status: 'open' | 'scheduled' | 'locked'; locked: boolean };
type Snapshot = { kind: 'checking' | 'unavailable' } | { kind: 'received'; draw: Draw | null; at: number };
const CHECKING: Snapshot = { kind: 'checking' };
const UNAVAILABLE: Snapshot = { kind: 'unavailable' };

export function useDailyRushDraw(slug: string | null) {
  const [snapshot, setSnapshot] = useState<Snapshot>(CHECKING);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!slug) return;
    let disposed = false;
    let active: AbortController | null = null;
    const refresh = async () => {
      if (disposed || active || document.hidden) return;
      const controller = new AbortController();
      active = controller;
      const timer = window.setTimeout(() => controller.abort(), 10_000);
      try {
        const response = await api.getPublicCurrentDraws(controller.signal, slug);
        if (controller.signal.aborted) throw new Error('Draw request timed out');
        if (response.success !== true || !Array.isArray(response.draws)) throw new Error('Invalid draw response');
        const matches = response.draws.filter(item => item?.lottery?.slug === slug);
        if (matches.length !== response.draws.length || matches.length > 1) throw new Error('Unexpected draw rows');
        let draw: Draw | null = null;
        if (matches.length === 1) {
          const { lottery, draw: row } = matches[0];
          const closesAt = Date.parse(row.salesCloseAt);
          const drawsAt = Date.parse(row.drawTime);
          const jackpot = String(lottery.jackpot);
          if (typeof row.id !== 'string' || !row.id || !Number.isSafeInteger(row.drawNumber) || row.drawNumber < 1 ||
              !Number.isFinite(closesAt) || !Number.isFinite(drawsAt) || closesAt > drawsAt ||
              typeof row.isLocked !== 'boolean' || !/^[0-9]+(?:\.[0-9]+)?$/.test(jackpot) ||
              (row.status !== 'open' && row.status !== 'scheduled' && row.status !== 'locked')) {
            throw new Error('Invalid current draw');
          }
          draw = { number: row.drawNumber, jackpot, closesAt, drawsAt, status: row.status, locked: row.isLocked,
            currency: lottery.currency === 'TON' || lottery.currency === 'USDT' ? lottery.currency : null };
        }
        if (!disposed && active === controller) {
          const at = Date.now();
          setNow(at);
          setSnapshot({ kind: 'received', draw, at });
        }
      } catch {
        if (!disposed && active === controller) setSnapshot(UNAVAILABLE);
      } finally {
        window.clearTimeout(timer);
        if (active === controller) active = null;
      }
    };
    const onVisibility = () => {
      active?.abort();
      active = null;
      setSnapshot(CHECKING);
      setNow(Date.now());
      void refresh();
    };
    void refresh();
    const poll = window.setInterval(refresh, 15_000);
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      disposed = true;
      active?.abort();
      window.clearInterval(poll);
      window.clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [slug]);

  if (snapshot.kind === 'checking') return { label: 'Checking draw…', draw: null, remaining: null };
  if (snapshot.kind !== 'received' || now - snapshot.at >= 25_000) return { label: 'Draw data unavailable', draw: null, remaining: null };
  const { draw } = snapshot;
  if (!draw || now >= draw.drawsAt) return { label: 'No upcoming draw', draw: null, remaining: null };
  if (draw.locked || draw.status === 'locked' || now >= draw.closesAt) return { label: 'Sales closed', draw, remaining: null };
  if (draw.status === 'scheduled') return { label: 'Sales not open yet', draw, remaining: null };
  return { label: 'Closes in', draw, remaining: draw.closesAt - now };
}
