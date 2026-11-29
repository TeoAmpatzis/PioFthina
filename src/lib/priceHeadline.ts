// The big price of a product (decision 10, owner 2026-11-17): the cheapest product price; its final price when that
// offer's shipping is known, else that price "+ shipping" (nothing about other offers: every figure is the one offer's).
import type { BaseListing } from '../types';
import { offerTotal, sortOffers } from './offers';

export type Headline =
  | { kind: 'total'; amount: number; price: number; shipping: number; listing: BaseListing }
  | { kind: 'plus'; amount: number; listing: BaseListing };

export function headlinePrice(listings: readonly BaseListing[]): Headline | null {
  const first = sortOffers([...listings])[0];
  if (!first) return null;
  const total = offerTotal(first);
  if (total != null) return { kind: 'total', amount: total, price: first.price, shipping: Math.round((total - first.price) * 100) / 100, listing: first };
  // No "known shipping from" of another offer: that figure belonged to a different shop and could be several times the price (QA audit #6).
  return { kind: 'plus', amount: first.price, listing: first };
}
