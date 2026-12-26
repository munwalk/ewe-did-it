/** 그림이 준비될 때까지 기다린다. 못 받아도 1.5초 뒤에는 넘어간다 */
export async function loadImage(src: string) {
  const image = new Image();
  image.src = src;
  if (!image.decode) return;
  await Promise.race([
    image.decode().catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, 1500)),
  ]);
}

export const loadImages = (srcs: string[]) => Promise.all(srcs.map(loadImage));
