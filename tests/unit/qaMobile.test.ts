// QA brief 4.7 (mobile, languages, consistency): G1, G2, G3, G14.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { productSpecs } from '../../src/components/catalogue/specs';
import { catCrumbs } from '../../src/shell/nav';
import type { BaseListing, CaseListing, MonitorListing } from '../../src/types';
import { Breadcrumbs } from '../../src/ui/nav';
import { specGroups } from '../../src/ui/specGroups';

vi.mock('../../src/lib/i18n', async (original) => ({ ...await original<typeof import('../../src/lib/i18n')>(), useLang: () => 'en' }));

const listing = (extra: object) => ({ id: 'x', source: 'skroutz', title: 't', chip: 'c', price: 50, ...extra }) as unknown as BaseListing;

describe('unit prices (G1)', () => {
  const unit = (lang: 'el' | 'en', cat: 'psu' | 'ram' | 'storage' | 'fan', extra: object) => productSpecs(cat, listing(extra), lang).at(-1)!.value!.replace(/\s/g, ' ');
  it('Greek writes a decimal comma, like the prices', () => {
    expect(unit('el', 'psu', { watts: 600 })).toBe('0,08 €/W');
    expect(unit('el', 'ram', { capacity: 16, modules: 2 })).toBe('3,13 €/GB');
    expect(unit('el', 'storage', { capacity: 2000 })).toBe('25,00 €/TB');
    expect(unit('el', 'fan', { pack: 3, size: 120 })).toBe('16,67 €/ανεμιστήρα');
  });
  it('English keeps the point', () => {
    expect(unit('en', 'psu', { watts: 600 })).toBe('€0.08/W');
    expect(unit('en', 'fan', { pack: 3, size: 120 })).toBe('€16.67/fan');
  });
});

describe('breadcrumbs', () => {
  it('laptops are not named twice (G2)', () => {
    expect(catCrumbs('en', 'laptops').map((c) => c.label)).toEqual(['Home', 'Laptops']);
    expect(catCrumbs('en', 'laptops', 'X').map((c) => [c.label, c.href])).toEqual([['Home', '/'], ['Laptops', '/laptops'], ['X', undefined]]);
    expect(catCrumbs('en', 'ram')).toHaveLength(3);
  });
  it('the separator before the phone dots stays visible (G3)', () => {
    for (const last of [undefined, 'X']) {
      const html = renderToStaticMarkup(createElement(Breadcrumbs, { items: catCrumbs('en', 'ram', last) }));
      const items = html.match(/<li.*?<\/li>/g)!;
      const dots = items.findIndex((li) => li.includes('…'));
      expect(items[dots - 1]).toContain('<svg');
      expect(items[dots - 1]).not.toContain('hidden sm:block');
    }
  });
});

describe('no Greek spec values in the English UI (G14)', () => {
  const value = (cat: 'case' | 'monitor', extra: object, label: string, lang: 'el' | 'en') =>
    specGroups(cat, [listing(extra) as CaseListing | MonitorListing], lang).flatMap((g) => g.items).find((i) => i.label === label)?.value;
  it('radiator mounts and monitor features', () => {
    const mounts = { radiatorMounts: 'Άνω, Μπροστά, Πίσω, Κάτω, Πλάι' };
    expect(value('case', mounts, 'Radiator mounts', 'en')).toBe('Top, Front, Rear, Bottom, Side');
    expect(value('case', mounts, 'Θέσεις ψυγείου', 'el')).toBe(mounts.radiatorMounts);
    expect(value('case', { radiatorMounts: '-' }, 'Radiator mounts', 'en')).toBeUndefined();
    const features = { pgFeatures: ['Ενσωματωμένα Ηχεία', 'USB Hub', 'Ενσωματωμένη Κάμερα'] };
    expect(value('monitor', features, 'Features', 'en')).toBe('Built-in speakers, USB Hub, Built-in camera');
    expect(value('monitor', features, 'Λειτουργίες', 'el')).toBe(features.pgFeatures.join(', '));
  });
});
