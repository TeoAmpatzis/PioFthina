// The uses a PC is picked by: one name and one icon on the home form, the guide and the builder (D3).
import { CircleHelp, Gamepad2, House, PenLine, type LucideIcon } from 'lucide-react';
import type { Text } from './i18n';

export const USE_LABEL = {
  gaming: { el: 'Gaming', en: 'Gaming' },
  everyday: { el: 'Σπίτι και γραφείο', en: 'Home and office' },
  creating: { el: 'Δημιουργία και streaming', en: 'Creating and streaming' },
  unsure: { el: 'Δεν ξέρω', en: 'Not sure' },
} satisfies Record<string, Text>;

export const USE_ICON: Record<keyof typeof USE_LABEL, LucideIcon> = { gaming: Gamepad2, everyday: House, creating: PenLine, unsure: CircleHelp };
