import { drawPhoto, type PhotoInput } from './drawPhoto';

/** 바로 보낼 수 있는 사진 파일까지 만든다 */
export async function takePhoto(input: PhotoInput, name: string) {
  const canvas = await drawPhoto(input);
  const blob = await new Promise<Blob | null>((done) =>
    canvas.toBlob(done, 'image/jpeg', 0.92),
  );
  if (!blob) throw new Error('사진 파일을 못 만들었다');
  return new File([blob], `${name}.jpg`, { type: 'image/jpeg' });
}

export type Sent = 'shared' | 'closed' | 'saved' | 'hold';

/**
 * 폰의 공유 창으로 보낸다. 안 되면 PC는 내려받고, 폰은 꾹 눌러서 저장하게 한다(hold).
 * 아이폰이 막지 않게 누르자마자 share를 부른다
 */
export async function sendPhoto(file: File, url: string): Promise<Sent> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (cause) {
      // 공유 창을 그냥 닫은 것은 오류가 아니다
      if ((cause as Error).name === 'AbortError') return 'closed';
    }
  }
  if (window.matchMedia('(pointer: coarse)').matches) return 'hold';
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  return 'saved';
}
