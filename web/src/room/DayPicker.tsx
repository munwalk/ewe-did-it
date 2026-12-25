import { useId, useRef } from 'react';
import { DAY_NAMES, EVERY_DAY, hasDay, MON_WED_FRI, toggleDay } from './days';

interface DayPickerProps {
  days: number;
  onChange: (days: number) => void;
}

/** "언제 할까요?" 매일이거나 요일을 고른다 */
export function DayPicker({ days, onChange }: DayPickerProps) {
  const every = useRef<HTMLButtonElement>(null);
  const title = useId();
  const picking = days !== EVERY_DAY;

  const pick = (day: number) => {
    const next = toggleDay(days, day);
    // 일곱 개를 다 고르면 요일 버튼이 사라지니 초점을 "매일"로 옮긴다
    if (next === EVERY_DAY) every.current?.focus();
    onChange(next);
  };

  return (
    <div className="day-picker" role="group" aria-labelledby={title}>
      <p id={title}>언제 할까요?</p>
      <div className="tabs">
        <button
          ref={every}
          type="button"
          className="choice"
          aria-pressed={!picking}
          onClick={() => onChange(EVERY_DAY)}
        >
          매일
        </button>
        <button
          type="button"
          className="choice"
          aria-pressed={picking}
          onClick={() => {
            if (!picking) onChange(MON_WED_FRI);
          }}
        >
          요일 고르기
        </button>
      </div>
      {picking && (
        <div className="days">
          {DAY_NAMES.map((name, day) => (
            <button
              key={name}
              type="button"
              className="day"
              aria-label={`${name}요일`}
              aria-pressed={hasDay(days, day)}
              onClick={() => pick(day)}
            >
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export const dayNote = (days: number) =>
  days === EVERY_DAY
    ? '하루라도 안 하면 양에 먼지가 묻어요'
    : '쉬는 날에는 안 해도 양이 깨끗해요';
