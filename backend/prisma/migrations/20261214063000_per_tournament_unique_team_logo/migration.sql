-- Drop global uniqueness on Team.logoUrl so teams in different tournaments can reuse logos
DROP INDEX IF EXISTS "Team_logoUrl_key";

-- Enforce composite uniqueness per tournament (multiple NULLs remain allowed)
CREATE UNIQUE INDEX "Team_tournamentId_logoUrl_key" ON "Team"("tournamentId", "logoUrl");
