// What the site says about a power supply's wattage (docs/qa/psu-series-proposal.md, owner 2026-12-26).
import { describe, expect, it } from 'vitest';
import { tr } from '../../src/lib/i18n';
import { blockedPsu, psuPower, realWatts } from '../../src/lib/psuPower';
import { partOf } from '../../src/lib/builderEngine';
import { slotModels } from '../../src/lib/builderData';
import { withMakerTables } from '../../src/lib/derive';
import { toPart } from '../../src/lib/pick';
import type { Latest, PsuListing } from '../../src/types';
import { psuProductKey } from '../../src/lib/psuProduct';

const kind = (key: string) => psuPower(key).kind;

describe('psuPower', () => {
  it('a listing title leads to its label through the builder key', () => {
    const l = { id: 'x:1', title: 'FSP/Fortron Vita BD 550W', brand: 'FSP', watts: 550, formFactor: 'ATX', efficiency: 'Bronze' };
    expect(tr('el', psuPower(psuProductKey(l)).text)).toBe('Ισχύς όπως τη δηλώνει ο κατασκευαστής');
  });
  // derive attaches the maker's watts to the listing at build time; the engine part carries it to rule 14.
  it.each([
    ['Gamdias Aura GP650 650W', 'Gamdias', 650, 'Bronze', 500],
    ['Gamdias Aura GP650 650W', 'Gamdias', 650, null, 500],
    ['Armaggeddon Voltron Bronze 235FX 470W', 'Armaggeddon', 470, 'Bronze', 'unknown'],
    ['FSP/Fortron Vita BD 550W', 'FSP', 550, 'Bronze', null],
  ])('%s: the engine part carries %s', (title, brand, watts, efficiency, ratedW) => {
    const l = { id: 'x:1', source: 'skroutz', title, brand, watts, efficiency, formFactor: 'ATX', chip: '', price: 50 };
    const latest = withMakerTables('psu', { updatedAt: '', sources: {}, listings: [l] } as unknown as Latest);
    const [model] = slotModels('psu', latest.listings as unknown as PsuListing[]);
    expect(toPart('psu', model).fields.ratedW).toBe(ratedW);
    expect(partOf('psu', model as never).fields.ratedW).toBe(ratedW);
    expect(realWatts(model.cheapest)).toBe(ratedW === 'unknown' ? null : (ratedW ?? watts));
  });
  it.each([
    ['bequiet|system11|650|ATX|Bronze', 'rated'],
    ['bequiet|bequietsystem11|650|ATX|Bronze', 'rated'], // the maker's name twice in the title
    ['bequiet|pure12gold|850|ATX|Gold', 'rated'], // its own certification in the name
    ['thermaltake|tr2s|700|ATX|Standard', 'rated'],
    ['thermaltake|tr2s|600|ATX|Standard', 'unchecked'], // only the 700 W was verified
    ['sharkoon|rebelp20gen2|850|ATX|Gold', 'rated'],
    ['sharkoon|rebelp20|850|ATX|Gold', 'unchecked'], // another revision
    ['fsp|vitagmwhite|850|ATX|Gold', 'unchecked'], // a variant word the list does not have
    ['other|system11|650|ATX|Bronze', 'unchecked'], // another maker
    ['asus|tuf|1000|ATX|Gold', 'max'],
    ['asus|tuf|1000|ATX|Platinum', 'unchecked'],
    ['nzxt|c750|750|ATX|Bronze', 'max'],
    ['nzxt|c750|750|ATX|Gold', 'unchecked'],
    ['nzxt|c750|750|ATX|?', 'unchecked'],
    ['lianli|sx1000p|1000|ATX|Platinum', 'max'],
    ['lianli|eg1200|1200|ATX|Gold', 'max'],
    ['lianli|eg1200|1000|SFX|Gold', 'unchecked'], // the title of another model
    ['xilence|performancec|650|ATX|Standard', 'unchecked'],
    ['id:shopflix:SF-1', 'unchecked'],
    ['constructor|x|1|ATX|?', 'unchecked'],
  ])('%s: %s', (key, want) => {
    expect(kind(key)).toBe(want);
    expect(blockedPsu(key)).toBe(false);
  });
  it.each([
    ['armaggeddon|voltronbronze300fx|600|ATX|Bronze', /300 W.*600 W/],
    ['armaggeddon|voltronbronze350fx|362|ATX|Bronze', /350 W.*362 W/],
    ['gamdias|auragp550|550|ATX|Standard', /400 W/],
    ['gamdias|auragp650|650|ATX|Standard', /500 W/],
    ['gamdias|auragp750|750|ATX|Standard', /600 W/],
    ['xilence|xp500r6|500|ATX|?', /350 W.*500 W/],
    ['xilence|performancec|500|ATX|?', /350 W.*500 W/], // e-shop.gr's title of this product says XP500R6
  ])('known figure %s: the maker’s number in both languages, never picked', (key, figures) => {
    const p = psuPower(key);
    expect(p.kind).toBe('known');
    expect(tr('el', p.text)).toMatch(figures);
    expect(tr('en', p.text)).toMatch(figures);
    expect(blockedPsu(key)).toBe(true);
  });
  it.each(['armaggeddon|voltronbronze235fx|470|ATX|Bronze', 'id:bestprice:2165372893', 'id:shopflix:SF-106978632', 'id:skroutz:54344986'])(
    'no maker figure for %s: the label gives no number, never picked',
    (key) => {
      expect(psuPower(key).kind).toBe('known');
      expect(tr('el', psuPower(key).text) + tr('en', psuPower(key).text)).not.toMatch(/\d/);
      expect(blockedPsu(key)).toBe(true);
    },
  );
});
