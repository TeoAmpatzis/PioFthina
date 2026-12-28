// What the site says about a power supply's wattage (docs/qa/psu-series-proposal.md, owner 2026-12-26).
import { describe, expect, it } from 'vitest';
import { tr } from '../../src/lib/i18n';
import { blockedPsu, psuPower, psuPowerText, realWatts } from '../../src/lib/psuPower';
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
  // Titles as the shops write them (public/data/psu/latest.json, 2026-12-28).
  it('shops that state different watts for one model: the fewest count, on the listing that claims more', () => {
    const l = (source: string, title: string, brand: string, watts: number) => ({ id: `${source}:${title}`, source, title, brand, watts, efficiency: 'Gold', formFactor: 'ATX', chip: '', price: 50 });
    const lowest = (...ls: ReturnType<typeof l>[]) => (withMakerTables('psu', { updatedAt: '', sources: {}, listings: ls } as unknown as Latest).listings as PsuListing[]).map((x) => x.lowestW ?? null);
    expect(lowest(l('bestprice', 'Corsair RMe Series RM850e 1000W', 'Corsair', 1000), l('shopflix', 'Corsair RM850e 850W Black', 'Corsair', 850))).toEqual([850, null]);
    // A series sold at several wattages, a year in the name, one shop with two versions: no disagreement.
    expect(lowest(l('bestprice', 'FSP Vita GM 850W', 'FSP', 850), l('shopflix', 'FSP Vita GM 750W', 'FSP', 750))).toEqual([null, null]);
    expect(lowest(l('bestprice', 'Seasonic Focus GX 2024 1000W', 'Seasonic', 1000), l('shopflix', 'Seasonic Focus GX 2024 750W', 'Seasonic', 750))).toEqual([null, null]);
    expect(lowest(l('skroutz', 'GameMax RGB-750 PRO 700W', 'GameMax', 700), l('skroutz', 'GameMax RGB-750 PRO ATX3 750W', 'GameMax', 750))).toEqual([null, null]);
    // Watts read from the page address, not the title, are no statement about this model.
    expect(lowest(l('skroutz', 'MSI MAG A650BNL Full Wired', 'MSI', 550), l('bestprice', 'MSI MAG A650BNL 650W', 'MSI', 650))).toEqual([null, null]);
    // The maker's own figure wins.
    expect(lowest(l('skroutz', 'Lian Li EG1200 1200W', 'Lian Li', 1200), l('shopflix', 'Lian Li EG1200 1000W', 'Lian Li', 1000))).toEqual([null, null]);
    expect(realWatts({ watts: 1000, lowestW: 850 })).toBe(850);
    expect(tr('el', psuPowerText('corsair|rm850e|1000|ATX|Gold', { lowestW: 850 }))).toContain('Οι πηγές διαφωνούν');
    expect(psuPowerText('corsair|rm850e|850|ATX|Gold', {})).toBe(psuPower('corsair|rm850e|850|ATX|Gold').text);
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
    ['supermicro|pws2k01pq|2000|ATX|Platinum', 'unchecked'], // its maker sells it for workstations and desktops
    ['chieftec|smart|600|ATX|Standard', 'unchecked'], // "Smart" of another maker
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
  // Keys as today's listings give them (public/data/psu/latest.json).
  it.each([
    ['Qoltec 1850W 80 Plus Platinum (50350)', 'Qoltec', 1850, 'Platinum', 1850],
    ['Qoltec 1650W Full Wired 80 Plus Platinum (50342)', 'Qoltec', 1650, 'Platinum', 1650],
    ['Qoltec 1600W Μαύρο Full Wired 80 Plus Gold (50147)', 'Qoltec', 1600, 'Gold', 1600],
    ['Qoltec 50351 1600W', 'Qoltec', 1600, null, 1600],
    ['Qoltec PCI-E Smart 1600W Full Wired', 'Qoltec', 1600, null, 1600],
    ['QOLTEC SET PCI-E SMART 1600W + ATX SILENTLINE 350W POWER SUPPLY', 'Qoltec', 1600, null, 1600],
    ['LC-Power LC1800 Mining Edition rev. 2.31 1800W Full Wired 80 Plus Gold', 'LC-Power', 1800, 'Gold', 1800],
    ['1stCOOL Miner 1600 1600W Semi Modular 80 Plus Gold', '1stCOOL', 1600, 'Gold', null],
    ['1stCOOL 1600W Μαύρο Semi Modular 80 Plus Gold (ECP-1600A-14-90)', '1stCOOL', 1600, 'Gold', null],
  ])('mining / server supply %s: never proposed, the text says what is confirmed', (title, brand, watts, efficiency, makerWatts) => {
    const key = psuProductKey({ id: 'x:1', title, brand, watts, efficiency, formFactor: 'ATX' });
    const p = psuPower(key);
    expect(blockedPsu(key)).toBe(true);
    expect(p.watts).toBe(makerWatts);
    expect(tr('en', p.text)).toMatch(makerWatts == null ? /^Probably meant for mining.*did not find/ : /^The manufacturer sells it for .*mining/);
    expect(tr('el', p.text)).toMatch(makerWatts == null ? /^Μάλλον προορίζεται για mining.*Δεν βρήκαμε/ : /^Ο κατασκευαστής το προορίζει για .*mining/);
  });
  it.each(['armaggeddon|voltronbronze235fx|470|ATX|Bronze', 'id:bestprice:2165372893', 'id:shopflix:SF-106978632', 'id:skroutz:54344986'])(
    'no figure in the text for %s: the label gives no number, never picked',
    (key) => {
      expect(psuPower(key).kind).toBe('known');
      expect(tr('el', psuPower(key).text) + tr('en', psuPower(key).text)).not.toMatch(/\d/);
      expect(blockedPsu(key)).toBe(true);
    },
  );
});
