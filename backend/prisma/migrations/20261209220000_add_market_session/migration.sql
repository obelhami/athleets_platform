-- CreateEnum
CREATE TYPE "MarketSessionStatus" AS ENUM ('OPEN', 'CLOSED');

-- CreateTable
CREATE TABLE "MarketSession" (
    "id" TEXT NOT NULL,
    "status" "MarketSessionStatus" NOT NULL DEFAULT 'OPEN',
    "durationSeconds" INTEGER NOT NULL,
    "activatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closesAt" TIMESTAMP(3) NOT NULL,
    "closedAt" TIMESTAMP(3),
    "activatedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MarketSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MarketSession_status_closesAt_idx" ON "MarketSession"("status", "closesAt");

-- CreateIndex
CREATE INDEX "MarketSession_activatedAt_idx" ON "MarketSession"("activatedAt");

-- AddForeignKey
ALTER TABLE "MarketSession" ADD CONSTRAINT "MarketSession_activatedById_fkey" FOREIGN KEY ("activatedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
