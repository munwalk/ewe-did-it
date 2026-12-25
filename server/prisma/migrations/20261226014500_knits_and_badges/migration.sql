-- CreateEnum
CREATE TYPE "knit_kind" AS ENUM ('scarf', 'hat', 'socks');

-- CreateEnum
CREATE TYPE "knit_color" AS ENUM ('navy', 'mustard', 'green');

-- CreateEnum
CREATE TYPE "play_kind" AS ENUM ('pet', 'shake');

-- AlterTable
ALTER TABLE "checkins" ADD COLUMN     "bathed" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "sheep" ADD COLUMN     "medals_seen" JSONB;

-- CreateTable
CREATE TABLE "shears" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "sheep_id" UUID NOT NULL,
    "sheared_on" DATE NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shears_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "knits" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "maker_id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "kind" "knit_kind" NOT NULL,
    "color" "knit_color" NOT NULL,
    "worn" BOOLEAN NOT NULL DEFAULT false,
    "gifted_at" TIMESTAMPTZ(3),
    "seen_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "knits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plays" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "sheep_id" UUID NOT NULL,
    "kind" "play_kind" NOT NULL,
    "done_on" DATE NOT NULL,

    CONSTRAINT "plays_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "shears_sheep_id_sheared_on_key" ON "shears"("sheep_id", "sheared_on");

-- CreateIndex
CREATE INDEX "knits_maker_id_idx" ON "knits"("maker_id");

-- CreateIndex
CREATE INDEX "knits_owner_id_idx" ON "knits"("owner_id");

-- CreateIndex
CREATE UNIQUE INDEX "knits_worn_key" ON "knits"("owner_id", "kind") WHERE ("worn" = true);

-- CreateIndex
CREATE UNIQUE INDEX "plays_sheep_id_kind_done_on_key" ON "plays"("sheep_id", "kind", "done_on");

-- CreateIndex
CREATE INDEX "washes_washer_id_idx" ON "washes"("washer_id");

-- AddForeignKey
ALTER TABLE "shears" ADD CONSTRAINT "shears_sheep_id_fkey" FOREIGN KEY ("sheep_id") REFERENCES "sheep"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knits" ADD CONSTRAINT "knits_maker_id_fkey" FOREIGN KEY ("maker_id") REFERENCES "sheep"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knits" ADD CONSTRAINT "knits_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "sheep"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plays" ADD CONSTRAINT "plays_sheep_id_fkey" FOREIGN KEY ("sheep_id") REFERENCES "sheep"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

