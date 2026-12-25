import type { Sheep, SheepState } from '../api';
import { isDirty } from '../meadow/geometry';
import type { SheepInfo } from '../sheep/info';
import { Sheet } from '../ui/Sheet';
import { SheepRow } from './SheepRow';

const MISSED: Partial<Record<SheepState, string>> = {
  dusty: '하루 빼먹었어요',
  dirty: '사흘째 안 했어요',
  sulky: '일주일째 안 했어요',
};

interface TubSheetProps {
  info: SheepInfo;
  /** 내 양이 첫 번째다 */
  sheep: Sheep[];
  myId: string;
  onWash: (id: string) => void;
  onClose: () => void;
}

/** PC에서 욕조를 눌렀을 때. 씻길 양을 고른다 */
export function TubSheet(props: TubSheetProps) {
  const { info, sheep, myId, onWash, onClose } = props;
  const dirty = sheep.filter(({ state }) => isDirty(state));
  return (
    <Sheet title="목욕통" onDismiss={onClose}>
      <p className="card-text">
        {dirty.length > 0
          ? '한 번 씻겨주면 주인이 할 때까지 못 씻겨줘요'
          : '다들 뽀송해서 씻길 양이 없어요'}
      </p>
      <ul className="rows">
        {dirty.map((one) => {
          const washable = one.id === myId || one.canWash;
          return (
            <SheepRow
              key={one.id}
              info={info}
              sheep={one}
              title={one.nickname}
              note={washable ? MISSED[one.state]! : '이미 씻겨줬어요'}
            >
              {washable && (
                <button
                  type="button"
                  className="small-button yellow"
                  aria-label={`${one.nickname} 씻기기`}
                  onClick={() => onWash(one.id)}
                >
                  씻기기
                </button>
              )}
            </SheepRow>
          );
        })}
      </ul>
    </Sheet>
  );
}
