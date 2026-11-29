// Header and bottom-bar links (V3 header, A2). A link shows only when its page exists in this build: /deals and /list
// arrived with Tasks 3.3 and 3.4 (gates G1, G2); /guide is always there.
import type { Text } from '../lib/i18n';
import { APP_SEGMENTS } from '../lib/routes';

export type NavId = 'guide' | 'builder' | 'deals' | 'list';
export const has = (segment: string) => (APP_SEGMENTS as readonly string[]).includes(segment);

export const NAV: { id: NavId; label: Text; href: string; enabled: boolean }[] = [
  { id: 'guide', label: { el: 'Οδηγός', en: 'Guide' }, href: '/guide', enabled: true },
  { id: 'builder', label: { el: 'PC Builder', en: 'PC Builder' }, href: '/builder', enabled: true },
  { id: 'deals', label: { el: 'Προσφορές', en: 'Deals' }, href: '/deals', enabled: has('deals') },
  { id: 'list', label: { el: 'Η λίστα μου', en: 'My list' }, href: '/list', enabled: has('list') },
];
