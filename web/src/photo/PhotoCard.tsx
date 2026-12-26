import type { Photo } from './usePhoto';

interface PhotoCardProps {
  photo?: Photo;
  failed: boolean;
}

/** 살짝 기울어진 사진 */
export function PhotoCard({ photo, failed }: PhotoCardProps) {
  return (
    <div className="photo" role="status">
      {photo ? (
        <img src={photo.url} alt="단체사진" />
      ) : (
        <p>{failed ? '사진이 안 찍혔어요. 다시 찍어볼까요?' : '찰칵...'}</p>
      )}
    </div>
  );
}
