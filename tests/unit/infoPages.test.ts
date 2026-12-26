// Task 5.1: the text pages' content. The rule texts of «Πώς βγαίνουν οι τιμές» are the UI's own constants, and every
// page has both languages for every string.
import { describe, expect, it } from 'vitest';
import { ABOUT, CONTACT, HOW_PRICES, PRIVACY, TERMS, TERMS_META, type InfoPageContent } from '../../src/content/pages';
import { CONTACT_EMAIL } from '../../src/lib/site';
import { LOW_MIN_DAYS } from '../../src/lib/data';
import { LOWEST_MIN_DAYS } from '../../src/lib/deals';
import { TIER_HELP } from '../../src/lib/tierText';
import { DEAL } from '../../src/ui/dealStrings';
import { PRICE } from '../../src/ui/priceStrings';

type Both = { el: string; en: string };
const pages: Record<string, InfoPageContent> = { ABOUT, HOW_PRICES, CONTACT, PRIVACY, TERMS };
/** Every text of a section: heading, paragraphs, cards, bullets, table cells and note (V4 blocks). */
const texts = (s: InfoPageContent['sections'][number]) => [s.heading, ...(s.paragraphs ?? []), ...(s.cards ?? []).flatMap((c) => [c.title, c.text]), ...(s.bullets ?? []), ...(s.table ? [...s.table.head, ...s.table.rows.flat()] : []), ...(s.note ? [s.note] : [])];
const all = (p: InfoPageContent, lang: 'el' | 'en') => p.sections.flatMap(texts).map((t) => (typeof t === 'string' ? t : t[lang])).join('\n');

describe('info pages', () => {
  it.each(Object.keys(pages))('%s: every section has a heading, an anchor and text in Greek and English', (name) => {
    const ids = new Set<string>();
    for (const s of pages[name].sections) {
      expect(s.id, `${name} section ${JSON.stringify(s.heading)}`).toBeTruthy();
      expect(ids.has(s.id!), `${name}: duplicate id ${s.id}`).toBe(false);
      ids.add(s.id!);
      for (const t of texts(s)) {
        expect(typeof t === 'string' ? t : t.el.trim(), name).toBeTruthy();
        expect(typeof t === 'string' ? t : t.en.trim(), name).toBeTruthy();
      }
    }
  });

  it.each(['el', 'en'] as const)('HOW_PRICES (%s) repeats the UI texts, not a copy of them', (lang) => {
    const text = all(HOW_PRICES, lang);
    for (const t of [TIER_HELP.gpu[lang], TIER_HELP.cpu[lang], PRICE.plusShipping[lang], DEAL.confirmedHelp[lang], DEAL.low[lang]]) expect(text).toContain(t);
  });

  it('HOW_PRICES has the deals anchor and the method changes, newest first, ending with the V3 line', () => {
    expect(HOW_PRICES.sections.find((s) => s.id === 'deals')).toBeTruthy();
    const changes = HOW_PRICES.sections.find((s) => s.id === 'changes')!;
    const last = changes.bullets![changes.bullets!.length - 1] as Both;
    expect(last.el).toBe('2026-11-18: νέα εμφάνιση· η μεγάλη τιμή είναι η φθηνότερη τιμή προϊόντος.');
    expect(last.en).toBe('2026-11-18: new look; the big price is the cheapest product price.');
    const dates = changes.bullets!.map((b) => (b as Both).el.slice(0, 10));
    expect([...dates].sort().reverse()).toEqual(dates);
  });

  it('the two "all-time low" rules wait for the same history, so one number in the text is true for both', () => {
    expect(LOW_MIN_DAYS).toBe(LOWEST_MIN_DAYS);
  });

  it('the list/product rule text quotes the constant that rule runs on (data.ts LOW_MIN_DAYS)', () => {
    const rule = HOW_PRICES.sections.find((s) => s.id === 'lowest')!.paragraphs![1] as Both;
    expect(rule.el).toContain(`${LOW_MIN_DAYS} ημερών`);
    expect(rule.en).toContain(`${LOW_MIN_DAYS} days`);
  });

  it.each(['el', 'en'] as const)('HOW_PRICES (%s) states one update frequency (A8)', (lang) => {
    const text = all(HOW_PRICES, lang);
    const said = (re: RegExp) => [...new Set(text.match(re))];
    expect(said(lang === 'el' ? /\d+ φορές τη μέρα/g : /\d+ times a day/g)).toEqual([lang === 'el' ? '3 φορές τη μέρα' : '3 times a day']);
    expect(said(lang === 'el' ? /κάθε \d+[–-]\d+ ώρες/g : /every \d+[–-]\d+ hours/g)).toEqual([lang === 'el' ? 'κάθε 6–10 ώρες' : 'every 6–10 hours']);
  });

  it('Terms makes exactly the six points: prices, buying, objectivity and reliability, PC Builder compatibility, license, trademarks (el and en)', () => {
    const el = all(TERMS, 'el');
    const en = all(TERMS, 'en');
    for (const s of ['χωρίς εγγύηση', 'στο κατάστημα', 'Αντικειμενικότητα και αξιοπιστία', 'ενημερωτικό χαρακτήρα', 'PolyForm Noncommercial', 'εμπορικά σήματα']) expect(el).toContain(s);
    for (const s of ['no guarantee', 'at the shop', 'Objectivity and reliability', 'for information only', 'PolyForm Noncommercial', 'trademarks']) expect(en).toContain(s);
    expect(TERMS.sections.length).toBe(6);
  });

  it('Terms links to Privacy and Contact and has a date; Contact links the privacy policy and names the address only in the hero', () => {
    for (const lang of ['el', 'en'] as const) {
      expect(all(TERMS, lang)).toContain('](/privacy)');
      expect(all(TERMS, lang)).toContain('](/contact)');
      expect(all(CONTACT, lang)).toContain('](/privacy)');
      expect(all(CONTACT, lang).split(`mailto:${CONTACT_EMAIL}`).join('')).not.toContain(CONTACT_EMAIL); // the link keeps its href, the text shows no raw address
      expect(TERMS_META(lang)).toMatch(/2026/);
    }
  });

  it('every privacy table cell folds at most into a first line and a rest, and no cell loses its text', () => {
    const rows = PRIVACY.sections.find((s) => s.id === 'browser')!.table!.rows;
    expect(rows.length).toBeGreaterThan(5);
    for (const r of rows) for (const c of r as Both[]) for (const lang of ['el', 'en'] as const) expect(c[lang].split('\n')[0].length, c[lang]).toBeLessThan(260);
  });

  it('About: 7 sources named, free without an account, photo removal as soon as we can, nothing about other sites or 24 hours', () => {
    const el = all(ABOUT, 'el');
    for (const s of ['Skroutz', 'BestPrice', 'Shopflix', 'e-shop.gr', 'Plaisio', 'PowerPC.gr', 'Kotsovolos', 'Δωρεάν, χωρίς λογαριασμό', 'το συντομότερο δυνατό', 'Ιστορικό τιμών έως ένα χρόνο']) expect(el).toContain(s);
    for (const s of ['24 ώρες', 'για πάντα', 'διαφημίσεις']) expect(el).not.toContain(s);
    expect(all(ABOUT, 'en')).toContain('as soon as possible');
  });
});
