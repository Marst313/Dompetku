/** Header Statistik — Figma 9:222 (tab compact). */
import type { LayoutChangeEvent } from 'react-native';

import { PeriodHeader } from '@/components/PeriodHeader';

import { STATS_TABS, type StatsTab } from './periods';

type Props = {
  tab: StatsTab;
  onTab: (t: StatsTab) => void;
  pill: string;
  /** null = periode tidak bisa dipilih (Tahunan/Total) → tanpa panah bawah. */
  onPill: (() => void) | null;
  onLayout?: (e: LayoutChangeEvent) => void;
};

export function StatsHeader({ tab, onTab, pill, onPill, onLayout }: Props) {
  return (
    <PeriodHeader
      title="Statistik"
      segments={{ options: STATS_TABS, value: tab, onChange: onTab, size: 'compact' }}
      pill={pill}
      onPill={onPill}
      onLayout={onLayout}
    />
  );
}
