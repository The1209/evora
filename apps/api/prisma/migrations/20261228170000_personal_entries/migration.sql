-- CreateTable
CREATE TABLE "personal_entries" (
    "user_id" UUID NOT NULL,
    "id" UUID NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "data" JSONB NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "personal_entries_pkey" PRIMARY KEY ("user_id","id")
);

-- AddForeignKey
ALTER TABLE "personal_entries" ADD CONSTRAINT "personal_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
