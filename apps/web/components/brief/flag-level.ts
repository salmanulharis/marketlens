import { Info, OctagonAlert, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { FlagLevel } from '@/lib/api';

interface LevelStyle {
  name: string;
  icon: LucideIcon;
  text: string;
  badge: string;
  cardBorder: string;
}

/** Each level has its own icon as well as its colour, so colour is never the only signal. */
export const FLAG_LEVELS: Record<FlagLevel, LevelStyle> = {
  CRITICAL: {
    name: 'Critical',
    icon: OctagonAlert,
    text: 'text-critical',
    badge: 'border-critical/25 bg-critical-soft text-critical',
    cardBorder: 'border-critical/45',
  },
  CAUTION: {
    name: 'Caution',
    icon: TriangleAlert,
    text: 'text-caution',
    badge: 'border-caution/25 bg-caution-soft text-caution',
    cardBorder: 'border-caution/45',
  },
  INFO: {
    name: 'Info',
    icon: Info,
    text: 'text-info',
    badge: 'border-info/25 bg-info-soft text-info',
    cardBorder: 'border-info/35',
  },
};
