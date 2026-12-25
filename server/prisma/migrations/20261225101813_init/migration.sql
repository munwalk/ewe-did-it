-- CreateTable
CREATE TABLE "rooms" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rooms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sheep" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "room_id" UUID NOT NULL,
    "nickname" TEXT NOT NULL,
    "goal" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "clean_on" DATE NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sheep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "checkins" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "sheep_id" UUID NOT NULL,
    "done_on" DATE NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "checkins_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "washes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "sheep_id" UUID NOT NULL,
    "washer_id" UUID NOT NULL,
    "washed_on" DATE NOT NULL,
    "seen_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "washes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "rooms_code_key" ON "rooms"("code");

-- CreateIndex
CREATE UNIQUE INDEX "sheep_token_hash_key" ON "sheep"("token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "sheep_room_id_nickname_key" ON "sheep"("room_id", "nickname");

-- CreateIndex
CREATE UNIQUE INDEX "checkins_sheep_id_done_on_key" ON "checkins"("sheep_id", "done_on");

-- CreateIndex
CREATE UNIQUE INDEX "washes_sheep_id_washed_on_key" ON "washes"("sheep_id", "washed_on");

-- AddForeignKey
ALTER TABLE "sheep" ADD CONSTRAINT "sheep_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checkins" ADD CONSTRAINT "checkins_sheep_id_fkey" FOREIGN KEY ("sheep_id") REFERENCES "sheep"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "washes" ADD CONSTRAINT "washes_sheep_id_fkey" FOREIGN KEY ("sheep_id") REFERENCES "sheep"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "washes" ADD CONSTRAINT "washes_washer_id_fkey" FOREIGN KEY ("washer_id") REFERENCES "sheep"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
