/**
 * Pure deterministic round-robin fixture generator (Circle Method).
 *
 * - Supports even and odd numbers of real teams without creating fake teams.
 *   When team count is odd, an internal null bye slot rotates through each round
 *   so every team gets exactly one bye per leg and zero fake matches are emitted.
 * - Single-leg (legs = 1): every unique pair plays once.
 * - Two-leg (legs = 2): Leg 2 mirrors Leg 1 with home and away reversed.
 * - Never generates self-matches or duplicate fixtures within the same leg.
 */
export function generateRoundRobinFixtures(
  teams,
  { tournamentId, stage, groupId = null, legs = 1 }
) {
  if (!Array.isArray(teams) || teams.length < 2) {
    return [];
  }

  const resolvedLegs = legs === 2 ? 2 : 1;
  const slots = [...teams];
  if (slots.length % 2 !== 0) {
    slots.push(null); // Internal bye sentinel only — never persisted
  }

  const slotCount = slots.length;
  const roundsPerLeg = slotCount - 1;
  const half = slotCount / 2;
  const leg1Matches = [];

  // Rotate indices [1 .. slotCount - 1] while keeping slots[0] fixed
  const rotating = slots.slice(1);

  for (let roundIdx = 0; roundIdx < roundsPerLeg; roundIdx += 1) {
    const roundNumber = roundIdx + 1;
    const currentOrder = [slots[0], ...rotating];

    for (let i = 0; i < half; i += 1) {
      const teamA = currentOrder[i];
      const teamB = currentOrder[slotCount - 1 - i];

      // Skip bye pairings cleanly
      if (!teamA || !teamB || teamA.id === teamB.id) {
        continue;
      }

      // Alternate home/away for the fixed team across rounds for balanced home fixtures
      const swapHomeAway = i === 0 && roundIdx % 2 === 1;
      const homeTeam = swapHomeAway ? teamB : teamA;
      const awayTeam = swapHomeAway ? teamA : teamB;

      leg1Matches.push({
        tournamentId,
        stage,
        groupId: groupId || null,
        roundNumber,
        legNumber: 1,
        homeTeamId: homeTeam.id,
        awayTeamId: awayTeam.id,
        scheduledAt: null,
        status: 'SCHEDULED',
        homeScore: 0,
        awayScore: 0,
        winnerTeamId: null,
      });
    }

    // Rotate clockwise: move last element to front of rotating slice
    rotating.unshift(rotating.pop());
  }

  if (resolvedLegs === 1) {
    return leg1Matches;
  }

  // Leg 2: exact return fixtures with home and away teams reversed
  const leg2Matches = leg1Matches.map((match) => ({
    ...match,
    roundNumber: match.roundNumber + roundsPerLeg,
    legNumber: 2,
    homeTeamId: match.awayTeamId,
    awayTeamId: match.homeTeamId,
    scheduledAt: null,
  }));

  return [...leg1Matches, ...leg2Matches];
}

/**
 * Formats a Prisma Match record with explicit schedule state derived from real fields
 * (without modifying the Prisma MatchStatus enum).
 */
export function formatMatchResponse(match) {
  if (!match) return null;
  const isScheduled = Boolean(match.scheduledAt);
  let displayStatus = match.status || 'SCHEDULED';
  if (displayStatus === 'SCHEDULED' && !isScheduled) {
    displayStatus = 'UNSCHEDULED';
  }

  return {
    ...match,
    isScheduled,
    displayStatus,
  };
}
