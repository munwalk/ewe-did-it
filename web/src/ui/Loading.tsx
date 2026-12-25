interface LoadingProps {
  /** 불러오는 동안 보여줄 글 */
  children: string;
  error: string;
  onRetry: () => void;
}

/** 창 안의 내용을 아직 못 받았을 때 */
export function Loading({ children, error, onRetry }: LoadingProps) {
  if (!error) return <p className="card-text">{children}</p>;
  return (
    <>
      <p className="card-text" role="alert">
        {error}
      </p>
      <button type="button" className="button primary" onClick={onRetry}>
        다시 해보기
      </button>
    </>
  );
}
