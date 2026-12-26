import { useState } from 'react';
import type { BadgeKey } from '../api';
import { MedalTab } from '../badges/MedalTab';
import { Sheet } from '../ui/Sheet';
import { StampTab } from './StampTab';

export type RecordTab = 'stamps' | 'medals';

const TABS: [RecordTab, string][] = [
  ['stamps', '도장'],
  ['medals', '메달'],
];

interface RecordSheetProps {
  code: string;
  today: string;
  monthStamps: number;
  start: RecordTab;
  /** 메달에서 처음에 골라둘 배지 */
  badge: BadgeKey;
  onClose: () => void;
}

/** 내 것만 본다 */
export function RecordSheet(props: RecordSheetProps) {
  const { code, today, monthStamps, start, badge, onClose } = props;
  const [tab, setTab] = useState(start);
  return (
    <Sheet title="내 기록" onDismiss={onClose}>
      <div className="tabs" role="group" aria-label="내 기록">
        {TABS.map(([key, name]) => (
          <button
            key={key}
            type="button"
            className="choice"
            aria-pressed={key === tab}
            onClick={() => setTab(key)}
          >
            {name}
          </button>
        ))}
      </div>
      {tab === 'stamps' ? (
        <StampTab code={code} today={today} count={monthStamps} />
      ) : (
        <MedalTab code={code} start={badge} />
      )}
    </Sheet>
  );
}
