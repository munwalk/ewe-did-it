import { useCallback, useEffect, useState } from 'react';
import { api, type Stamps } from '../api';
import { DAY_NAMES } from '../room/days';
import { NextIcon } from '../ui/icons';
import { Loading } from '../ui/Loading';
import { monthDays, monthName, shiftMonth, stampText } from './month';

interface StampTabProps {
  code: string;
  today: string;
  /** 이번 달 도장 수. 켜둔 사이에 바뀌면 다시 받는다 */
  count: number;
}

/** 인증한 날에 도장이 찍힌 달력. 빠진 날은 아무 표시도 하지 않는다 */
export function StampTab({ code, today, count }: StampTabProps) {
  const thisMonth = today.slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const [stamps, setStamps] = useState<Stamps>();
  const [error, setError] = useState('');
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let closed = false;
    api.stamps(code, month).then(
      (found) => {
        if (closed) return;
        setError('');
        setStamps(found);
      },
      (cause: Error) => {
        if (!closed) setError(cause.message);
      },
    );
    return () => {
      closed = true;
    };
  }, [code, month, count, tries]);

  const retry = useCallback(() => {
    setError('');
    setTries((now) => now + 1);
  }, []);

  if (error || !stamps) {
    return (
      <Loading error={error} onRetry={retry}>
        도장을 꺼내는 중이에요
      </Loading>
    );
  }

  // 달을 넘기는 동안에는 도장 없이 날짜만 보여준다
  const days = stamps.month === month ? stamps.days : undefined;
  const { blanks, last } = monthDays(month);
  const arrow = (by: number, label: string, can: boolean) => (
    <button
      type="button"
      className="month-arrow"
      aria-label={label}
      // disabled로 하면 끝에 왔을 때 초점을 잃는다
      aria-disabled={!can}
      data-back={by < 0}
      onClick={() => can && setMonth(shiftMonth(month, by))}
    >
      <NextIcon />
    </button>
  );
  return (
    <section className="stamps">
      <header>
        {arrow(-1, '이전 달', month > stamps.firstMonth)}
        <h3 aria-live="polite">{monthName(month)}</h3>
        {arrow(1, '다음 달', month < thisMonth)}
      </header>
      <ul className="calendar-names" aria-hidden="true">
        {DAY_NAMES.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
      <ol className="calendar">
        {Array.from({ length: last }, (_, i) => {
          const day = i + 1;
          const stamped = days?.includes(day);
          const isToday = month === thisMonth && day === Number(today.slice(8));
          return (
            <li
              key={day}
              data-today={isToday}
              aria-label={`${day}일${isToday ? ', 오늘' : ''}${stamped ? ', 도장' : ''}`}
              style={i === 0 ? { gridColumnStart: blanks + 1 } : undefined}
            >
              {day}
              {stamped && <img src="/fx/stamp.webp" alt="" />}
            </li>
          );
        })}
      </ol>
      <p role="status">
        {days && stampText(month, days.length, month === thisMonth)}
      </p>
    </section>
  );
}
