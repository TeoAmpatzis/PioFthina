import { CloudOff, PackageX, RotateCw, SearchX } from 'lucide-react';
import { tr, useLang } from '../lib/i18n';
import { Button } from './Button';
import { STATE } from './stateStrings';
import { EmptyState } from './states';

/** Empty, load error, or a product no source sells any more: one sentence and, when `onAction` is given, one action. `compact`: for a list row (gone only). */
export function DataState({ kind, onAction, compact }: { kind: 'empty' | 'error' | 'gone'; onAction?: () => void; compact?: boolean }) {
  const lang = useLang();
  if (kind === 'gone') {
    const action = onAction && <Button variant="secondary" onClick={onAction}>{tr(lang, STATE.goneAction)}</Button>;
    return <EmptyState icon={PackageX} title={tr(lang, STATE.gone)} action={action} compact={compact} />;
  }
  const error = kind === 'error';
  const action = onAction && (
    <Button variant={error ? 'primary' : 'secondary'} icon={error ? RotateCw : undefined} onClick={onAction}>
      {tr(lang, error ? STATE.errorAction : STATE.emptyAction)}
    </Button>
  );
  const state = <EmptyState icon={error ? CloudOff : SearchX} title={tr(lang, error ? STATE.error : STATE.empty)} action={action} />;
  return error ? <div role="alert">{state}</div> : state;
}
