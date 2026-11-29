import type { Lang, Text } from '../lib/i18n';
import { SOURCES } from '../lib/sources';
import type { SourceName } from '../types';

/** «Δες στο Skroutz» / «See on Skroutz»: one wording for every source button (decision A2-8). */
export const seeOn = (lang: Lang, s: SourceName) => (lang === 'el' ? `Δες στο ${SOURCES[s].label}` : `See on ${SOURCES[s].label}`);

/** The age line under the button: «τιμή πριν από 2 ώρ.» / «price 2 h ago» ({t} = ui/strings `ago`). */
export const PRICE_AGE: Text = { el: 'τιμή {t}', en: 'price {t}' };
