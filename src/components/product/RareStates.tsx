// The product page's two rare states, in their own chunk so the page's first script stays within its budget (R2):
// a model no longer sold, and a ?source=/?id= selection that no longer exists.
import { PackageX } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { tr, useLang } from '../../lib/i18n';
import { href } from '../../shell/nav';
import { PageTitle } from '../../shell/PageTitle';
import type { Category } from '../../types';
import { LinkButton } from '../../ui/Button';
import type { Crumb } from '../../ui/nav';
import { UI } from '../../ui/strings';

const DataState = lazy(() => import('../../ui/DataState').then((m) => ({ default: m.DataState })));

export function Gone({ cat, crumbs }: { cat: Category; crumbs: Crumb[] }) {
  const lang = useLang();
  return (
    <div className="flex flex-col items-start gap-4" data-gone>
      <PageTitle crumbs={crumbs} title={UI.goneTitle} />
      {/* A model no longer in the build has no entry (lib/derive.modelChunks writes current models only): no last
          price, history or alternatives to show here, so the category link stands in for «Δες παρόμοια». */}
      <Suspense fallback={null}>
        <DataState kind="gone" />
      </Suspense>
      <LinkButton variant="primary" icon={PackageX} href={href.category(cat)}>
        {tr(lang, UI.goneAction)}
      </LinkButton>
    </div>
  );
}

export function SelectionUnavailable({ cat, slug, crumbs }: { cat: Category; slug: string; crumbs: Crumb[] }) {
  const lang = useLang();
  return (
    <div className="flex flex-col items-start gap-4" data-selection-unavailable>
      <PageTitle
        crumbs={crumbs}
        title={{
          el: 'Η επιλογή προϊόντος δεν είναι διαθέσιμη',
          en: 'Product selection unavailable',
        }}
        subtitle={{
          el: 'Η συγκεκριμένη καταχώριση δεν βρέθηκε. Μπορείς να δεις τις διαθέσιμες εναλλακτικές της οικογένειας.',
          en: 'This listing could not be found. You can view the available family alternatives.',
        }}
      />
      <LinkButton href={`/${cat}/${slug}`} variant="secondary">
        {tr(lang, {
          el: 'Προβολή οικογένειας προϊόντων',
          en: 'View product family',
        })}
      </LinkButton>
    </div>
  );
}
