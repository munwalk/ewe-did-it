import type { ReactNode } from 'react';
import { Backdrop } from '../season/Backdrop';

interface IntroProps {
  title: string;
  /** 창 위에 서 있는 팻말이나 양 */
  art: ReactNode;
  children: ReactNode;
}

/** 방 만들기, 양 만들기, 링크 화면. 빈 들판에 그림 하나와 창 하나만 있다 */
export function Intro({ title, art, children }: IntroProps) {
  return (
    <main className="screen">
      <div className="scene">
        <Backdrop />
      </div>
      <div className="intro">
        <div className="intro-art">{art}</div>
        <section className="card">
          <h2>{title}</h2>
          {children}
        </section>
      </div>
    </main>
  );
}
