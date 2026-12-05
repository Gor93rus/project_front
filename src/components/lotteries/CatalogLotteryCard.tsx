import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import type { Lottery } from '../../data/lotteries';
import type { DrawFeedCard } from './useDrawFeedPreview';
import './catalog-lottery-card.css';

// Distinguish near-duplicate colors here without changing other game surfaces.
const MOBILE_CATALOG_ACCENTS: Partial<Record<string, string>> = {
  'weekend-special': '#F05454',
  'flash-drive': '#777FF6',
  'flash-pro': '#29BDAA',
};

export function CatalogLotteryCard({ lottery, previewDrawFooter, feed }: { lottery: Lottery; previewDrawFooter?: boolean; feed?: DrawFeedCard }) {
  const name = lottery.slug === 'bounty-2x2' ? 'Bounty' : lottery.name;
  // У Rush API slug отличается от канонического маршрута; остальные совпадают.
  const route = lottery.slug === 'daily-rush-4x20' ? '/lottery/daily-rush' : `/lottery/${lottery.slug}`;
  const jackpot = feed ? feed.draw?.jackpot ?? '—' : String(lottery.jackpot);
  const style = { '--catalog-accent': MOBILE_CATALOG_ACCENTS[lottery.slug] ?? lottery.accentColor } as CSSProperties;

  // Название остаётся доступным скринридеру; визуально оно будет частью ассета.
    return (
      <article className="catalog-lottery-card catalog-lottery-card--compact" style={style} aria-label={name}>
        <div className="catalog-compact__art" aria-hidden="true" />
        <div className="catalog-compact__content">
          <div className="catalog-compact__prize">
            <span className="catalog-lottery-card__label">Jackpot</span>
            <div><strong data-long-amount={jackpot.length > 6 || undefined}>{jackpot}</strong>{(!feed || feed.draw) && <span className="catalog-lottery-card__currency">TON</span>}</div>
          </div>
          <div className="catalog-compact__footer">
            {feed ? (
              <div className="catalog-compact__summary catalog-compact__feed">
                <div className="catalog-compact__summary-line">
                  <span className="catalog-compact__countdown">{feed.status}{feed.countdown && <> <strong>{feed.countdown}</strong></>}</span>
                  {feed.draw && feed.price && <span className="catalog-compact__ticket">{feed.price} TON<span className="catalog-compact__summary-muted"> / ticket</span></span>}
                </div>
                <div className="catalog-compact__summary-line catalog-compact__summary-muted">
                  {feed.draw ? <><span>Draw #{feed.draw.number}</span><span>{feed.draw.tickets.toLocaleString('en-US')} tickets sold</span></>
                    : feed.price && <span>{feed.price} TON / ticket</span>}
                </div>
              </div>
            ) : previewDrawFooter ? (
              <div className="catalog-compact__summary">
                <div className="catalog-compact__summary-line">
                  <span className="catalog-compact__countdown">Draw in <strong>04:32</strong></span>
                  <span className="catalog-compact__ticket">{lottery.ticketPrice} TON<span className="catalog-compact__summary-muted"> / ticket</span></span>
                </div>
                <div className="catalog-compact__summary-line catalog-compact__summary-muted">
                  <span>Draw #12847</span>
                  <span>1,247 tickets sold</span>
                </div>
              </div>
            ) : <div className="catalog-compact__details">
              <div><span className="catalog-lottery-card__label">Next draw</span><span className="catalog-compact__ticket" aria-label="Next draw time unavailable">—</span></div>
              <div className="catalog-compact__draw-number"><span className="catalog-lottery-card__label">Draw #</span><span className="catalog-compact__ticket" aria-label="Next draw number unavailable">—</span></div>
              <div><span className="catalog-lottery-card__label">Ticket</span><span className="catalog-compact__ticket">{lottery.ticketPrice} TON</span></div>
            </div>}
            {feed && !feed.canPlay ? <button className="catalog-compact__play-disabled" type="button" disabled>Play <span aria-hidden="true">→</span></button>
              : <Link to={route} aria-label={`Play ${name} — open game`} title={feed ? 'Open game' : 'Open game; demo amounts are not an offer'}>Play <span aria-hidden="true">→</span></Link>}
          </div>
        </div>
      </article>
    );
}
