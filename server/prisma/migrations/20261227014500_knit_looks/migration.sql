-- 새로 추가한 색은 이 트랜잭션 안에서 쓸 수 없다. 기본값이나 제약에 넣지 않는다
-- AlterEnum
ALTER TYPE "knit_color" ADD VALUE 'pink';
ALTER TYPE "knit_color" ADD VALUE 'sky';
ALTER TYPE "knit_color" ADD VALUE 'purple';
ALTER TYPE "knit_color" ADD VALUE 'white';
ALTER TYPE "knit_color" ADD VALUE 'rainbow';

-- CreateEnum
CREATE TYPE "knit_pattern" AS ENUM ('stripe', 'snow');

-- AlterTable: 이미 뜬 옷은 둘 다 null이라 민무늬 그대로다
ALTER TABLE "knits" ADD COLUMN     "accent" "knit_color",
ADD COLUMN     "pattern" "knit_pattern";

-- 둘 다 있거나 둘 다 없어야 한다
ALTER TABLE "knits" ADD CONSTRAINT "knits_pattern_accent_check" CHECK (("pattern" IS NULL) = ("accent" IS NULL));
