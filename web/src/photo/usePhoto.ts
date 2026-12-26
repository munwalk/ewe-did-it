import { useEffect, useState } from 'react';
import type { RoomView } from '../api';
import { seatOrder } from '../room/seatOrder';
import { backdropImage } from '../season/backdrops';
import { PHONE_CLOUDS } from '../season/cloudList';
import { useSky } from '../season/SkyProvider';
import type { PhotoInput } from './drawPhoto';
import { type Sent, sendPhoto, takePhoto } from './photoFile';
import { dateText, photoLine } from './photoLine';
import { firstSeats, shuffleSeats } from './seats';

const MOST = 5;

export interface Photo {
  file: File;
  url: string;
}

const SAID: Partial<Record<Sent, string>> = {
  saved: '사진을 내려받았어요',
  hold: '사진을 꾹 눌러서 저장하세요',
};

/** 지금 내 화면의 배경과 양들로 사진을 찍는다. 찍은 뒤에 친구가 바뀌어도 사진은 그대로다 */
export function usePhoto(view: RoomView, line?: string) {
  const { shown, night } = useSky();
  const [shot, setShot] = useState<PhotoInput>(() => {
    const sheep = seatOrder(view.sheep, view.me?.sheepId).slice(0, MOST);
    const { season, look } = shown;
    return {
      background: backdropImage(season, look, night),
      night,
      clouds: season === 'summer' && look === 'c' ? PHONE_CLOUDS : [],
      sheep: sheep.map(({ nickname, state, wearing }) => ({
        name: nickname,
        state,
        wearing,
      })),
      seats: firstSeats(sheep.length),
      title: view.room.name,
      line: line ?? photoLine(sheep),
      date: dateText(view.today),
    };
  });
  const [photo, setPhoto] = useState<Photo>();
  const [failed, setFailed] = useState(false);
  const [said, setSaid] = useState('');

  useEffect(() => {
    let closed = false;
    let url: string | undefined;
    takePhoto(shot, `우리 양떼 ${shot.date}`).then(
      (file) => {
        if (closed) return;
        url = URL.createObjectURL(file);
        setPhoto({ file, url });
      },
      () => {
        if (!closed) setFailed(true);
      },
    );
    return () => {
      closed = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [shot]);

  return {
    photo,
    failed,
    said,
    /** 자리를 섞어서 다시 찍는다 */
    again: () => {
      setPhoto(undefined);
      setFailed(false);
      setSaid('');
      setShot((now) => ({ ...now, seats: shuffleSeats(now.seats) }));
    },
    send: async () => {
      if (photo) setSaid(SAID[await sendPhoto(photo.file, photo.url)] ?? '');
    },
  };
}
