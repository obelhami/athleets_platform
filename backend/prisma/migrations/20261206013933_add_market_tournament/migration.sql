-- CreateEnum
CREATE TYPE "MarketWindowType" AS ENUM ('WINTER_MARKET', 'SUMMER_MARKET');

-- CreateEnum
CREATE TYPE "InviteStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED', 'EXPIRED');

-- AlterTable
ALTER TABLE "Tournament" ADD COLUMN     "activeMarketType" "MarketWindowType",
ADD COLUMN     "marketClosesAt" TIMESTAMP(3),
ADD COLUMN     "marketOpenedAt" TIMESTAMP(3);
