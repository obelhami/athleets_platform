-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'BDS';

-- AlterTable
ALTER TABLE "BDS" ADD COLUMN     "role" "Role" NOT NULL DEFAULT 'BDS';

-- CreateIndex
CREATE INDEX "BDS_role_idx" ON "BDS"("role");
