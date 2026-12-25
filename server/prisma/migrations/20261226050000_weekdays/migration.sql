-- AlterTable
ALTER TABLE "sheep" ADD COLUMN     "days" SMALLINT NOT NULL DEFAULT 127,
ADD COLUMN     "due_on" DATE;

-- 이미 있는 양은 매일이고, 상태가 하나도 바뀌지 않는다
UPDATE "sheep" SET "due_on" = "clean_on" + 1;
ALTER TABLE "sheep" ALTER COLUMN "due_on" SET NOT NULL;

-- 요일을 하나는 골라야 한다
ALTER TABLE "sheep" ADD CONSTRAINT "sheep_days_check" CHECK ("days" BETWEEN 1 AND 127);

-- AlterTable
ALTER TABLE "checkins" ADD COLUMN     "prev_due_on" DATE;

-- 마이그레이션하는 순간에 누른 것도 취소할 수 있게 한다
UPDATE "checkins" SET "prev_due_on" = "prev_clean_on" + 1 WHERE "prev_clean_on" IS NOT NULL;
