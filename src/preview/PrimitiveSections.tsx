// Dev-only: the V4 board primitives (pill tabs, segmented, switch, tiles, CTA, add-card, overlays, sparkline,
// fit pill, glass/dots/blobs, motion, type). Board sources: Main, Deals, Builder, Cats, Category, Product, NavMob.
import { ArrowRight, Plus } from 'lucide-react';
import { useState } from 'react';
import { tr, useLang, type Text } from '../lib/i18n';
import { FitBadge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Toggle } from '../ui/filters';
import { BottomSheet } from '../ui/overlays';
import { PillTabs, Segmented } from '../ui/Segmented';
import { Sparkline } from '../ui/Sparkline';
import { Section, Spec } from './kit';

// Board point strings (Main.dc.html 694: the RAM and GPU deal lines, 200×48).
const RAM = '0.0,4.0 28.6,4.0 57.1,6.0 85.7,8.5 114.3,9.0 142.9,12.0 157.1,18.4 171.4,24.2 178.6,30.6 185.7,44.0 192.9,30.1 200.0,30.1';
const GPU = '0.0,4.0 28.6,4.0 35.7,5.0 57.1,5.2 85.7,5.5 92.9,6.1 100.0,6.5 114.3,6.0 121.4,6.5 135.7,6.8 142.9,7.5 157.1,7.9 178.6,7.9 185.7,8.3 192.9,44.0 200.0,44.0';
const PRICES = [103.6, 101, 99.9, 99.9, 97.5, 95, 96.2, 91, 88.4, 86, 79.9, 74.5, 72, 67.9];

const t = (el: string, en: string): Text => ({ el, en });

export function PrimitivesSection() {
  const lang = useLang();
  const [cat, setCat] = useState('all');
  const [mode, setMode] = useState('pc');
  const [theme, setTheme] = useState('dark');
  const [on, setOn] = useState(true);
  const [row, setRow] = useState(false);
  const tabs = [
    { v: 'all', label: tr(lang, t('Όλα', 'All')), n: '1.101' },
    { v: 'gpu', label: tr(lang, t('Κάρτες', 'Cards')), n: '84' },
    { v: 'cpu', label: tr(lang, t('Επεξεργαστές', 'Processors')), n: '57' },
    { v: 'ram', label: tr(lang, t('Μνήμες', 'Memory')), n: '212' },
  ];
  return (
    <Section
      id="primitives"
      title={t('Στοιχεία V4 (boards)', 'V4 primitives (boards)')}
      intro={t(
        'Τα κοινά κομμάτια των boards, μόνο με tokens: δείτε τα σε σκούρο και φωτεινό. Η κίνηση σταματά με «λιγότερη κίνηση».',
        'The shared pieces of the boards, tokens only: check them in dark and light. Motion stops with "reduce motion".',
      )}
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <Spec label={t('Pill tabs (προσφορές)', 'Pill tabs (deals)')}>
          <PillTabs label={tr(lang, t('Κατηγορία', 'Category'))} value={cat} onChange={setCat} options={tabs} />
        </Spec>
        <Spec label={t('Segmented (λειτουργία, θέμα)', 'Segmented (mode, theme)')}>
          <div className="flex flex-col gap-3">
            <Segmented
              label={tr(lang, t('Τι ψάχνεις', 'What you need'))}
              value={mode}
              onChange={setMode}
              options={[
                { v: 'pc', label: tr(lang, t('Ολόκληρο PC', 'A whole PC')) },
                { v: 'part', label: tr(lang, t('Ένα κομμάτι', 'One part')) },
              ]}
            />
            <Segmented
              label={tr(lang, t('Θέμα', 'Theme'))}
              value={theme}
              onChange={setTheme}
              options={[
                { v: 'dark', label: tr(lang, t('Σκούρο', 'Dark')) },
                { v: 'light', label: tr(lang, t('Φωτεινό', 'Light')) },
                { v: 'system', label: tr(lang, t('Συσκευή', 'Device')) },
              ]}
            />
          </div>
        </Spec>
        <Spec label={t('Διακόπτης', 'Switch')}>
          <div className="flex max-w-sm flex-col gap-3">
            <Toggle label={tr(lang, t('Μόνο ιστορικά χαμηλές', 'All-time lows only'))} checked={on} onChange={setOn} />
            <button type="button" role="switch" aria-label={tr(lang, t('Σύγκριση', 'Comparison'))} aria-checked={row} onClick={() => setRow(!row)} className="ui-switch-row">
              <span className="ui-switch" data-on={row} aria-hidden="true" />
              {tr(lang, row ? t('Στη σύγκριση (1/4)', 'In comparison (1/4)') : t('Πρόσθεσε στη σύγκριση', 'Add to comparison'))}
            </button>
          </div>
        </Spec>
        <Spec label={t('Fit pill', 'Fit pill')}>
          <div className="flex flex-wrap gap-2">
            <FitBadge state="ok">{tr(lang, t('Ταιριάζει', 'Fits'))}</FitBadge>
            <FitBadge state="likely">{tr(lang, t('Μάλλον ταιριάζει', 'Probably fits'))}</FitBadge>
            <FitBadge state="unknown">{tr(lang, t('Δεν επιβεβαιώνεται', 'Not confirmed'))}</FitBadge>
            <FitBadge state="no">{tr(lang, t('Δεν ταιριάζει', "Doesn't fit"))}</FitBadge>
          </div>
        </Spec>
      </div>

      <Spec label={t('CTA με sheen, gradient, gradient κείμενο', 'CTA with sheen, gradient, gradient text')}>
        <div className="flex flex-wrap items-center gap-4">
          <Button variant="primary" className="ui-cta">
            {tr(lang, t('Βρες μου 3 προτάσεις', 'Find me 3 builds'))}
            <ArrowRight className="inline h-4 w-4" aria-hidden="true" />
          </Button>
          <Button variant="primary" className="ui-cta" force="hover">
            {tr(lang, t('Πάνω (hover)', 'Hover'))}
          </Button>
          <Button variant="primary" className="ui-cta" disabled>
            {tr(lang, t('Ανενεργό', 'Disabled'))}
          </Button>
          <span className="ui-grad disp num rounded-[14px] px-3 py-1 text-3xl -rotate-6">−34%</span>
          <span className="disp text-display-s">
            {tr(lang, t('Πέφτουν ', 'Dropping '))}
            <span className="ui-grad-text">{tr(lang, t('τώρα', 'now'))}</span>
          </span>
        </div>
      </Spec>

      <div className="grid gap-4 md:grid-cols-3">
        <a href="#primitives" className="ui-gt flex flex-col gap-1 p-[14px]">
          <span className="text-xs font-black uppercase tracking-[.08em] text-success-fg">{tr(lang, t('Σήμερα', 'Today'))}</span>
          <strong>{tr(lang, t('Tile (.gt): hover = πορτοκαλί άκρη', 'Tile (.gt): hover = orange edge'))}</strong>
        </a>
        <div className="ui-gt ui-gt--grad flex flex-col gap-1 p-4">
          <strong>{tr(lang, t('Gradient πλαίσιο (βοήθεια)', 'Gradient border (help card)'))}</strong>
          <span className="text-sm text-muted">{tr(lang, t('Category.dc.html 207', 'Category.dc.html 207'))}</span>
        </div>
        <div className="ui-gt ui-gt--feat flex flex-col gap-1 p-4">
          <strong className="disp text-2xl">{tr(lang, t('Κάρτες γραφικών', 'Graphics cards'))}</strong>
          <span className="text-sm">{tr(lang, t('Γεμάτο tile (μωσαϊκό)', 'Filled tile (mosaic)'))}</span>
        </div>
        <div className="ui-tint flex flex-col gap-1 p-[18px]">
          <span className="text-xs font-bold uppercase tracking-[.08em] text-muted">{tr(lang, t('Σύνολο', 'Total'))}</span>
          <span className="disp num ui-grad-text text-display-m">1.252,60 €</span>
        </div>
        <div className="ui-tint ui-tint--ok p-4 text-sm">{tr(lang, t('Όλα ταιριάζουν μεταξύ τους.', 'Everything fits together.'))}</div>
        <div className="ui-tint ui-tint--danger p-4 text-sm" role="note">
          {tr(lang, t('Η μνήμη δεν ταιριάζει με τη μητρική.', "The memory doesn't fit the motherboard."))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Spec label={t('Κάρτα προσθήκης', 'Add card')}>
          <button type="button" className="ui-add">
            <Plus className="h-[18px] w-[18px]" aria-hidden="true" />
            {tr(lang, t('Διάλεξε επεξεργαστή', 'Pick a processor'))}
          </button>
        </Spec>
        <Spec label={t('Κάρτα προσθήκης (ουδέτερη)', 'Add card (quiet)')}>
          <button type="button" className="ui-add ui-add--quiet">
            {tr(lang, t('Οθόνη', 'Monitor'))}
          </button>
        </Spec>
      </div>

      <Spec label={t('Sparkline', 'Sparkline')}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="ui-card p-3">
            <Sparkline pts={RAM} tone="p" area draw width="100%" height={64} label={tr(lang, t('Τιμή 30 ημερών: πτώση', '30-day price: down'))} />
          </div>
          <div className="ui-card p-3">
            <Sparkline pts={GPU} tone="s" area width="100%" height={64} />
          </div>
          <div className="ui-card p-3">
            <Sparkline pts={PRICES} tone="ok" width={200} height={40} box={[200, 40]} />
          </div>
          <div className="ui-card p-3">
            <Sparkline pts={[...PRICES].reverse()} tone="up" area width={84} height={52} box={[84, 52]} />
          </div>
        </div>
      </Spec>

      <Spec label={t('Γυαλί, πλέγμα κουκκίδων, blobs', 'Glass, dot grid, blobs')}>
        <div className="relative h-56 overflow-hidden rounded-tile border border-line bg-page">
          <span className="ui-blob ui-blob--p ui-drift-1 -left-24 -top-32 h-96 w-96" aria-hidden="true" />
          <span className="ui-blob ui-blob--s ui-drift-2 -right-24 -top-24 h-80 w-80" aria-hidden="true" />
          <span className="ui-blob ui-blob--h ui-drift-3 -bottom-40 left-1/3 h-80 w-80" aria-hidden="true" />
          <span className="ui-dots absolute inset-0" aria-hidden="true" />
          <div className="relative flex h-full flex-wrap items-center justify-center gap-4 p-4">
            <span className="ui-glass rounded-xl px-4 py-3 text-sm font-bold">ui-glass</span>
            <span className="ui-glass-strong rounded-xl px-4 py-3 text-sm font-bold">ui-glass-strong</span>
          </div>
        </div>
      </Spec>

      <Spec label={t('Κίνηση (μόνο χωρίς «λιγότερη κίνηση»)', 'Motion (only without "reduce motion")')}>
        <div className="flex flex-wrap items-end gap-6 text-xs text-muted">
          {(
            [
              ['float', <span key="f" className="float block h-8 w-8 rounded-lg bg-p" />],
              ['float2', <span key="f2" className="float2 block h-8 w-8 rounded-lg bg-s" />],
              ['pulse', <span key="p" className="pulse block h-8 w-8 rounded-full bg-h" />],
              ['blink', <span key="b" className="blink block h-8 w-8 rounded-full bg-accent" />],
              ['rgb', <span key="r" className="rgb block h-8 w-8 rounded-full ui-grad" />],
            ] as const
          ).map(([name, el]) => (
            <span key={name} className="flex flex-col items-center gap-2">
              {el}
              {name}
            </span>
          ))}
          <svg width="160" height="40" viewBox="0 0 160 40" aria-hidden="true">
            <rect className="spin" x="8" y="8" width="24" height="24" rx="4" fill="rgb(var(--p))" />
            <rect className="spin slow" x="48" y="8" width="24" height="24" rx="4" fill="rgb(var(--s))" />
            <circle className="ping" cx="100" cy="20" r="6" fill="none" stroke="rgb(var(--h))" strokeWidth="2" />
            <path className="flow" d="M120 20h36" stroke="rgb(var(--trace) / var(--trace-a))" strokeWidth="3" />
          </svg>
          <span className="flex flex-col gap-2">
            <span className="ui-skeleton block h-4 w-40" />
            <span className="ui-skeleton block h-4 w-28" />
          </span>
        </div>
      </Spec>

      <Spec label={t('Τύποι: .disp και .num', 'Type: .disp and .num')}>
        <div className="flex flex-wrap items-baseline gap-6">
          <span className="disp text-display-l">PioFthina</span>
          <span className="disp num text-number-xl">508,92 €</span>
          <span className="num text-sm text-muted">1.101 · 85.948</span>
        </div>
      </Spec>

      <Spec label={t('Drawer (δεξιά, ακτίνα 26)', 'Drawer (right, radius 26)')}>
        <div className="ui-scrim flex justify-end overflow-hidden rounded-tile p-4">
          <BottomSheet inline open side="right" title={tr(lang, t('Διάλεξε κάρτα γραφικών', 'Pick a graphics card'))} onClose={() => {}}>
            <p className="text-sm text-muted">{tr(lang, t('Η λίστα του picker μπαίνει εδώ.', 'The picker list goes here.'))}</p>
          </BottomSheet>
        </div>
      </Spec>
    </Section>
  );
}
