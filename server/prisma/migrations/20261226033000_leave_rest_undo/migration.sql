-- AlterTable
ALTER TABLE "checkins" ADD COLUMN     "prev_clean_on" DATE;

-- AlterTable
-- 이미 있는 양의 last_seen_at은 마이그레이션한 시간으로 채워진다
ALTER TABLE "sheep" ADD COLUMN     "last_seen_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "left_at" TIMESTAMPTZ(3),
ADD COLUMN     "resting_at" TIMESTAMPTZ(3);

-- CreateIndex
CREATE UNIQUE INDEX "sheep_active_nickname_key" ON "sheep"("room_id", "nickname") WHERE ("left_at" IS NULL AND "resting_at" IS NULL);

-- CreateIndex
CREATE INDEX "sheep_room_id_idx" ON "sheep"("room_id");

-- DropIndex
DROP INDEX "sheep_room_id_nickname_key";
