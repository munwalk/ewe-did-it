import type { CSSProperties } from 'react';
import { PC, useMedia } from '../ui/useMedia';
import { NIGHT_CLOUD, PC_CLOUDS, PHONE_CLOUDS } from './cloudList';

/** 뭉게구름. 배경 바로 위에서 왼쪽에서 오른쪽으로 천천히 흘러간다 */
export function Clouds({ night }: { night: boolean }) {
  const pc = useMedia(PC);
  return (
    <div className="clouds" style={{ opacity: night ? NIGHT_CLOUD : 1 }}>
      {(pc ? PC_CLOUDS : PHONE_CLOUDS).map(
        ({ image, width, left, top, seconds }) => (
          <img
            key={left}
            src={image}
            alt=""
            style={
              {
                top: `${top}%`,
                '--width': width / 100,
                '--left': left / 100,
                '--seconds': `${seconds}s`,
              } as CSSProperties
            }
          />
        ),
      )}
    </div>
  );
}
