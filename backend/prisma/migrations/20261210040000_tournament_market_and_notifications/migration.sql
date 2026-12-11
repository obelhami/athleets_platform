-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "NotificationType" AS ENUM ('MARKET_OPENED', 'MARKET_CLOSING_SOON');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Remove legacy non-tournament MarketSession rows safely (does not touch tournaments, teams, matches, or users)
DELETE FROM "MarketSession";

-- Drop old campus index & column, add required tournamentId and reminder15SentAt
DROP INDEX IF EXISTS "MarketSession_campus_status_closesAt_idx";
DROP INDEX IF EXISTS "MarketSession_status_closesAt_idx";

ALTER TABLE "MarketSession" DROP COLUMN IF EXISTS "campus";
ALTER TABLE "MarketSession" ADD COLUMN IF NOT EXISTS "tournamentId" TEXT NOT NULL;
ALTER TABLE "MarketSession" ADD COLUMN IF NOT EXISTS "reminder15SentAt" TIMESTAMP(3);

ALTER TABLE "MarketSession"
    ADD CONSTRAINT "MarketSession_tournamentId_fkey"
    FOREIGN KEY ("tournamentId") REFERENCES "Tournament"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX IF NOT EXISTS "MarketSession_tournamentId_status_closesAt_idx"
    ON "MarketSession"("tournamentId", "status", "closesAt");

CREATE INDEX IF NOT EXISTS "MarketSession_status_closesAt_reminder15SentAt_idx"
    ON "MarketSession"("status", "closesAt", "reminder15SentAt");

-- CreateTable: Notification (persisted tournament market notifications with per-recipient deduplication)
CREATE TABLE IF NOT EXISTS "Notification" (
    "id" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "readAt" TIMESTAMP(3),
    "userId" TEXT NOT NULL,
    "tournamentId" TEXT NOT NULL,
    "marketSessionId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Notification_marketSessionId_userId_type_key"
    ON "Notification"("marketSessionId", "userId", "type");

CREATE INDEX IF NOT EXISTS "Notification_userId_readAt_createdAt_idx"
    ON "Notification"("userId", "readAt", "createdAt");

CREATE INDEX IF NOT EXISTS "Notification_tournamentId_idx"
    ON "Notification"("tournamentId");

ALTER TABLE "Notification"
    ADD CONSTRAINT "Notification_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Notification"
    ADD CONSTRAINT "Notification_tournamentId_fkey"
    FOREIGN KEY ("tournamentId") REFERENCES "Tournament"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Notification"
    ADD CONSTRAINT "Notification_marketSessionId_fkey"
    FOREIGN KEY ("marketSessionId") REFERENCES "MarketSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
