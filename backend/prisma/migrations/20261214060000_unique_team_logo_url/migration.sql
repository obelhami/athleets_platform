-- Normalize blank logoUrl values to NULL so unassigned clubs never collide
UPDATE "Team"
SET "logoUrl" = NULL
WHERE "logoUrl" IS NOT NULL AND BTRIM("logoUrl") = '';

-- Deduplicate any existing duplicate non-null logoUrl values, preserving the earliest team assignment
WITH ranked_logos AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY "logoUrl"
      ORDER BY "createdAt" ASC, "id" ASC
    ) AS rn
  FROM "Team"
  WHERE "logoUrl" IS NOT NULL
)
UPDATE "Team" AS t
SET "logoUrl" = NULL
FROM ranked_logos AS r
WHERE t.id = r.id AND r.rn > 1;

-- Enforce global uniqueness on non-null Team.logoUrl values across all tournaments
CREATE UNIQUE INDEX "Team_logoUrl_key" ON "Team"("logoUrl");
