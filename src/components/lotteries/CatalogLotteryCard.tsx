import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import type { Lottery } from '../../data/lotteries';
import './catalog-lottery-card.css';

export function CatalogLotteryCard({ lottery }: { lottery: Lottery }) {
  const name = lottery.slug === 'bounty-2x2' ? 'Bounty' : lottery.name;
  // У Rush API slug отличается от канонического маршрута; остальные совпадают.
  const route = lottery.slug === 'daily-rush-4x20' ? '/lottery/daily-rush' : `/lottery/${lottery.slug}`;
  const style = { '--catalog-accent': lottery.accentColor } as CSSProperties;

  // Название остаётся доступным скринридеру; визуально оно будет частью ассета.
    return (
      <article className="catalog-lottery-card catalog-lottery-card--compact" style={style} aria-label={name}>
        <div className="catalog-compact__art" aria-hidden="true" />
        <div className="catalog-compact__content">
          <div className="catalog-compact__prize">
            <span className="catalog-lottery-card__label">Jackpot</span>
            <div><strong>{String(lottery.jackpot)}</strong><span className="catalog-lottery-card__currency">TON</span></div>
          </div>
          <div className="catalog-compact__footer">
            <div className="catalog-compact__details">
              <div><span className="catalog-lottery-card__label">Next draw</span><span className="catalog-compact__ticket" aria-label="Next draw time unavailable">—</span></div>
              <div className="catalog-compact__draw-number"><span className="catalog-lottery-card__label">Draw #</span><span className="catalog-compact__ticket" aria-label="Next draw number unavailable">—</span></div>
              <div><span className="catalog-lottery-card__label">Ticket</span><span className="catalog-compact__ticket">{lottery.ticketPrice} TON</span></div>
            </div>
            <Link to={route} aria-label={`Play ${name} — open game`} title="Open game; demo amounts are not an offer">Play <span aria-hidden="true">→</span></Link>
          </div>
        </div>
      </article>
    );
}