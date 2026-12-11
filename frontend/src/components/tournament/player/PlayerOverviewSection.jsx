import { useMemo } from 'react';
import { Button } from '../../Button';
import { formatCompetitionDate, getStatusBadgeStyle } from '../../../utils/tournamentTheme';
import { resolveTournamentKnockoutState } from '../../../utils/knockoutBracket';
import { GroupStandingsSection } from '../GroupStandingsSection';
import { KnockoutBracketTab } from '../KnockoutBracketTab';
import { LeagueStandingsCard } from '../LeagueStandingsCard';
import { LeagueWinnersPodium } from '../LeagueWinnersPodium';
import { TournamentMarketBanner } from '../TournamentMarketBanner';
import { PlayerAvatar, TeamCrest } from '../TournamentVisuals';
import { FootballPlayerCard } from '../FootballPlayerCard';

const CARD_THEME_ORDER = { legend: 0, special: 1, elite: 2 };

export function PlayerOverviewSection({
  tournament,
  theme,
  myTeam,
  isCaptainOfMyTeam,
  teams,
  groups = [],
  matches = [],
  loadingTeams = false,
  teamsError = '',
  loadingGroups = false,
  groupsError = '',
  loadingMatches = false,
  matchesError = '',
  onRetry,
  pendingInvites,
  respondingInviteId,
  inviteResponseError,
  inviteResponseSuccess,
  onRespondInvite,
  onSelectTab,
  onInspectTeam,
  onOpenPlayer,
  playerStatsById = {},
  playerCardThemesById = {},
}) {
  const isLeague = tournament.format === 'LIGA';
  const knockoutState = useMemo(
    () =>
      isLeague
        ? null
        : resolveTournamentKnockoutState(tournament, groups, teams, matches),
    [isLeague, tournament, groups, teams, matches]
  );
  const statusInfo = getStatusBadgeStyle(tournament.status);
  const dbTeamsCount = tournament._count?.teams ?? teams.length;
  const dbMatchesCount = tournament._count?.matches ?? matches.length;

  // Map real user profiles (including 42 Intra avatarUrl) from loaded tournament teams
  const realUserById = new Map();
  const galleryPlayers = [];
  for (const team of teams || []) {
    for (const member of team.members || []) {
      const u = member.user;
      const uid = u?.id || member.userId;
      if (u?.id) realUserById.set(u.id, u);
      if (uid && !galleryPlayers.some((item) => item.uid === uid)) {
        const cardTheme = playerCardThemesById[uid] || 'elite';
        galleryPlayers.push({
          uid,
          user: u,
          role: member.role,
          team,
          teamName: team.name,
          joinedAt: member.joinedAt,
          stats: playerStatsById[uid] || null,
          cardTheme,
        });
      }
    }
  }
  galleryPlayers.sort((a, b) => {
    const orderDiff =
      (CARD_THEME_ORDER[a.cardTheme] ?? 2) - (CARD_THEME_ORDER[b.cardTheme] ?? 2);
    if (orderDiff !== 0) return orderDiff;
    return (b.stats?.goals ?? 0) - (a.stats?.goals ?? 0);
  });

  const roadmapStages =
    tournament.format === 'GROUPS'
      ? [
          {
            id: 'registration',
            label: 'Club Registration',
            detail: `${dbTeamsCount} / ${tournament.teamCount} clubs registered`,
            active: tournament.status === 'REGISTRATION',
            done: ['READY_TO_START', 'ONGOING', 'COMPLETED'].includes(tournament.status),
          },
          {
            id: 'ready',
            label: 'Ready to Start',
            detail:
              tournament.status === 'READY_TO_START'
                ? 'Registration closed · Awaiting kickoff'
                : 'Rosters & groups finalized',
            active: tournament.status === 'READY_TO_START',
            done: ['ONGOING', 'COMPLETED'].includes(tournament.status),
          },
          {
            id: 'groups',
            label: 'In Progress',
            detail: `${tournament.groupCount || '—'} groups · Top ${tournament.qualifiersCount} advance`,
            active: tournament.status === 'ONGOING',
            done: tournament.status === 'COMPLETED',
          },
          {
            id: 'completed',
            label: 'Completed',
            detail: tournament.status === 'COMPLETED' ? 'Competition concluded' : 'Final standings & results',
            active: tournament.status === 'COMPLETED',
            done: tournament.status === 'COMPLETED',
          },
        ]
      : [
          {
            id: 'registration',
            label: 'Club Registration',
            detail: `${dbTeamsCount} / ${tournament.teamCount} clubs registered`,
            active: tournament.status === 'REGISTRATION',
            done: ['READY_TO_START', 'ONGOING', 'COMPLETED'].includes(tournament.status),
          },
          {
            id: 'ready',
            label: 'Ready to Start',
            detail:
              tournament.status === 'READY_TO_START'
                ? 'Registration closed · Awaiting kickoff'
                : 'League clubs confirmed',
            active: tournament.status === 'READY_TO_START',
            done: ['ONGOING', 'COMPLETED'].includes(tournament.status),
          },
          {
            id: 'league',
            label: 'In Progress',
            detail: `Round-robin · ${tournament.leagueLegs} leg${tournament.leagueLegs > 1 ? 's' : ''}`,
            active: tournament.status === 'ONGOING',
            done: tournament.status === 'COMPLETED',
          },
          {
            id: 'champion',
            label: 'Completed',
            detail: tournament.status === 'COMPLETED' ? 'Competition concluded' : 'Season title decided',
            active: tournament.status === 'COMPLETED',
            done: tournament.status === 'COMPLETED',
          },
        ];

  return (
    <div className="space-y-6">
      {/* Pending Invitation Banner (explicitly NOT confirmed team membership!) */}
      {pendingInvites.length > 0 && (
        <section className="overflow-hidden rounded-2xl border-2 border-[#547792] bg-gradient-to-r from-[#213448] to-[#2e4964] p-5 text-white shadow-md">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#EAE0CF] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#213448]">
              Pending Invitation · Not Yet Confirmed
            </span>
          </div>
          <p className="mt-2 text-sm text-[#94B4C1]">
            You have {pendingInvites.length} pending squad invitation
            {pendingInvites.length > 1 ? 's' : ''} in <strong>{tournament.name}</strong>. Accept to
            join the club and unlock your My Team locker room.
          </p>

          {inviteResponseError && (
            <div
              role="alert"
              className="mt-3 rounded-xl border border-red-300/60 bg-red-500/20 px-4 py-2.5 text-xs text-red-100"
            >
              {inviteResponseError}
            </div>
          )}
          {inviteResponseSuccess && (
            <div
              role="status"
              className="mt-3 rounded-xl border border-[#EAE0CF]/50 bg-[#EAE0CF]/15 px-4 py-2.5 text-xs text-[#EAE0CF]"
            >
              {inviteResponseSuccess}
            </div>
          )}

          <div className="mt-4 space-y-3">
            {pendingInvites.map((invite) => {
              const inviterProfile = invite.invitedBy
                ? {
                    ...invite.invitedBy,
                    avatarUrl:
                      invite.invitedBy.avatarUrl ||
                      realUserById.get(invite.invitedBy.id)?.avatarUrl ||
                      null,
                  }
                : null;

              return (
              <div
                key={invite.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-white/15 bg-white/5 p-3.5 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <TeamCrest team={invite.team} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-white">
                      {invite.team?.name || 'Club Invitation'}
                    </p>
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-[#94B4C1]">
                      {inviterProfile && (
                        <PlayerAvatar key={inviterProfile.id} player={inviterProfile} size="xs" />
                      )}
                      <p className="truncate">
                        Invited by{' '}
                        {inviterProfile
                          ? `${inviterProfile.firstName || ''} ${inviterProfile.lastName || ''}`.trim() ||
                            inviterProfile.intraLogin ||
                            'Team Captain'
                          : 'Team Captain'}
                        {inviterProfile?.intraLogin ? ` (@${inviterProfile.intraLogin})` : ''}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="flex flex-col gap-2 min-[360px]:flex-row sm:shrink-0">
                  <Button
                    size="sm"
                    variant="cream"
                    className="sm:!w-auto"
                    loading={respondingInviteId === invite.id}
                    onClick={() => onRespondInvite(invite, 'ACCEPT')}
                  >
                    Accept Invite
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-white/30 bg-transparent text-white hover:bg-white/10 sm:!w-auto"
                    loading={respondingInviteId === invite.id}
                    onClick={() => onRespondInvite(invite, 'DECLINE')}
                  >
                    Decline
                  </Button>
                </div>
              </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Read-only Tournament Market Banner for Confirmed Participants (Players & Captains) */}
      {myTeam && (
        <TournamentMarketBanner
          tournament={tournament}
          canManage={false}
          enabled={Boolean(myTeam && tournament?.id)}
        />
      )}

      {/* Competition Progression Roadmap */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-[#213448] px-5 py-3.5 text-white">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#94B4C1]">
              Competition Pathway
            </p>
            <h3 className="text-sm font-extrabold tracking-tight text-white sm:text-base">
              {theme.competitionLabel} · {tournament.campus}
            </h3>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusInfo.classes}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${statusInfo.dot}`} />
            {statusInfo.label}
          </span>
        </div>

        <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4">
          {roadmapStages.map((stage, index) => (
            <div
              key={stage.id}
              className={`rounded-xl border p-4 transition ${
                stage.active
                  ? 'border-[#213448] bg-[#EAE0CF]/35 shadow-2xs'
                  : stage.done
                    ? 'border-[#94B4C1]/60 bg-slate-50/90'
                    : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex h-7 w-7 items-center justify-center rounded-lg text-xs font-extrabold ${
                    stage.active
                      ? 'bg-[#213448] text-[#EAE0CF]'
                      : stage.done
                        ? 'bg-[#547792] text-white'
                        : 'bg-slate-100 text-[#547792]'
                  }`}
                >
                  0{index + 1}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#547792]">
                  {stage.active ? 'Current Phase' : stage.done ? 'Completed' : 'Upcoming'}
                </span>
              </div>
              <p className="mt-3 text-sm font-extrabold text-[#213448]">{stage.label}</p>
              <p className="mt-1 text-xs text-[#547792]">{stage.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Player Membership Spotlight + Official Dossier */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Player Membership & Status Card */}
        <section className="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6 lg:col-span-7">
          {myTeam ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3.5">
                  <TeamCrest team={myTeam} size="lg" />
                  <div className="min-w-0">
                    <span className="inline-block rounded-full bg-[#213448] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#EAE0CF]">
                      {isCaptainOfMyTeam ? 'Confirmed · Team Captain' : 'Confirmed · Squad Member'}
                    </span>
                    <h3 className="mt-1 truncate text-xl font-extrabold tracking-tight text-[#213448]">
                      {myTeam.name}
                    </h3>
                    <p className="text-xs text-[#547792]">
                      {myTeam.rosterCount ?? myTeam.members?.length ?? 0} /{' '}
                      {myTeam.maxPlayersPerTeam || tournament.maxPlayersPerTeam} squad members
                    </p>
                  </div>
                </div>
                <Button size="sm" className="sm:!w-auto" onClick={() => onSelectTab('my-team')}>
                  Open My Team &rarr;
                </Button>
              </div>

              {(myTeam.members || []).length > 0 && (
                <div className="border-t border-slate-100 pt-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                    Teammates ({myTeam.members.length})
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {myTeam.members.slice(0, 6).map((member) => {
                      const p = member.user;
                      return (
                        <button
                          key={member.id || member.userId}
                          type="button"
                          onClick={() =>
                            onOpenPlayer({
                              user: p,
                              role: member.role,
                              teamName: myTeam.name,
                              joinedAt: member.joinedAt,
                            })
                          }
                          className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 py-1 pl-1 pr-3 text-xs font-semibold text-[#213448] transition hover:border-[#547792] hover:bg-[#EAE0CF]/35"
                        >
                          <PlayerAvatar player={p} size="xs" />
                          <span className="truncate">
                            {p?.intraLogin ? `@${p.intraLogin}` : p?.firstName || 'Player'}
                          </span>
                          {member.role === 'CAPTAIN' && (
                            <span className="rounded bg-[#213448] px-1 text-[9px] font-bold text-[#EAE0CF]">
                              C
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                Your Tournament Participation
              </p>
              <h3 className="text-lg font-extrabold tracking-tight text-[#213448]">
                {loadingTeams
                  ? 'Checking Tournament Rosters...'
                  : dbTeamsCount === 0
                    ? 'Registration Opening Soon'
                    : 'Not Currently Assigned to a Club'}
              </h3>
              <p className="text-xs leading-relaxed text-[#547792]">
                {loadingTeams
                  ? 'Loading real team rosters from the competition database.'
                  : dbTeamsCount === 0
                    ? 'No clubs have been registered in this tournament yet. Once campus coordinators register clubs and assign captains, squads will appear here.'
                    : 'You are not a confirmed member of any club in this competition yet. Check your Team Invites inbox if a captain invites you to join a squad.'}
              </p>
            </div>
          )}

          <div className="mt-5 grid grid-cols-2 gap-2 border-t border-slate-100 pt-4 sm:grid-cols-4">
            <Button size="sm" variant="outline" onClick={() => onSelectTab('groups')}>
              {isLeague ? 'League' : 'Groups'}
            </Button>
            <Button size="sm" variant="outline" onClick={() => onSelectTab('teams')}>
              Teams
            </Button>
            <Button size="sm" variant="outline" onClick={() => onSelectTab('matches')}>
              Matches
            </Button>
            <Button size="sm" variant="secondary" onClick={() => onSelectTab('statistics')}>
              Statistics
            </Button>
          </div>
        </section>

        {/* Right: Official Competition Metadata */}
        <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6 lg:col-span-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
            Official Details
          </p>
          <h3 className="mt-0.5 text-lg font-extrabold tracking-tight text-[#213448]">
            Competition Information
          </h3>

          <dl className="mt-4 divide-y divide-slate-100 text-xs">
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="font-semibold text-[#547792]">Host Campus</dt>
              <dd className="font-bold text-[#213448]">{tournament.campus}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="font-semibold text-[#547792]">Kickoff Date</dt>
              <dd className="font-bold text-[#213448]">
                {formatCompetitionDate(tournament.startDate)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="font-semibold text-[#547792]">Registered Clubs</dt>
              <dd className="font-bold text-[#213448]">
                {dbTeamsCount} / {tournament.teamCount}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="font-semibold text-[#547792]">Scheduled Matches</dt>
              <dd className="font-bold text-[#213448]">{dbMatchesCount}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="font-semibold text-[#547792]">Squad Size</dt>
              <dd className="font-bold text-[#213448]">
                {tournament.minPlayersPerTeam}–{tournament.maxPlayersPerTeam} players
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="font-semibold text-[#547792]">Transfer Market</dt>
              <dd className="font-bold text-[#213448]">
                {tournament.activeMarketType
                  ? tournament.activeMarketType.replace('_', ' ')
                  : 'Closed'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="font-semibold text-[#547792]">Organizer</dt>
              <dd className="truncate font-bold text-[#213448]">
                {tournament.bds
                  ? `${tournament.bds.firstName} ${tournament.bds.lastName}`
                  : 'Campus BDS'}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Tournament Player Cards Gallery (Compact Collectible Cards — Click to Expand) */}
      {galleryPlayers.length > 0 && (
        <section
          data-testid="overview-player-cards-gallery"
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                Collectible Roster Gallery
              </p>
              <h3 className="mt-0.5 text-lg font-extrabold tracking-tight text-[#213448]">
                Tournament Players ({galleryPlayers.length})
              </h3>
              <p className="mt-0.5 text-xs text-[#547792]">
                Click any card to open the full collectible player card and real tournament stats.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab('teams')}
              className="text-xs font-bold text-[#547792] transition hover:text-[#213448]"
            >
              Browse clubs &rarr;
            </button>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {galleryPlayers.slice(0, 12).map((entry) => (
              <FootballPlayerCard
                key={entry.uid}
                variant="gallery"
                theme={entry.cardTheme}
                player={entry.user}
                role={entry.role}
                team={entry.team}
                teamName={entry.teamName}
                stats={entry.stats}
                testId={`overview-gallery-card-${entry.uid}`}
                onClick={() => onOpenPlayer(entry)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Single League Winners Podium + Full Leaderboard (Always visible for LIGA) */}
      {isLeague && (
        <div className="space-y-6">
          <LeagueWinnersPodium
            tournament={tournament}
            teams={teams}
            matches={matches}
            myTeamId={myTeam?.id || ''}
            loading={loadingTeams && teams.length === 0}
            onSelectTeam={onInspectTeam}
          />
          <LeagueStandingsCard
            tournament={tournament}
            theme={theme}
            teams={teams}
            matches={matches}
            loading={loadingTeams}
            error={teamsError}
            onRetry={onRetry}
            myTeamId={myTeam?.id || ''}
            onSelectTeam={onInspectTeam}
            highlightTopThree
          />
        </div>
      )}

      {/* Group Standings (Always visible for GROUPS — clean tables without group podiums on Overview) */}
      {!isLeague && (
        <GroupStandingsSection
          tournament={tournament}
          theme={theme}
          groups={groups}
          teams={teams}
          matches={matches}
          myTeamId={myTeam?.id || ''}
          loadingGroups={loadingGroups}
          groupsError={groupsError}
          onRetryGroups={onRetry}
          loadingMatches={loadingMatches}
          matchesError={matchesError}
          onRetryMatches={onRetry}
          onSelectTeam={onInspectTeam}
          showGroupPodiums={false}
        />
      )}

      {/* Automatic Read-Only Knockout Bracket (Appears immediately once Group Stage completes or real knockout fixtures exist) */}
      {!isLeague && knockoutState?.shouldAutoDisplayOnOverview && (
        <KnockoutBracketTab
          embedded
          tournament={tournament}
          groups={groups}
          teams={teams}
          matches={matches}
          loadingMatches={loadingMatches}
          matchesError={matchesError}
          onRetryMatches={onRetry}
          loadingGroups={loadingGroups}
          myTeamId={myTeam?.id || ''}
          isOrganizer={false}
          onGoToGroups={() => onSelectTab('groups')}
          onOpenFullKnockout={() => onSelectTab('knockout')}
        />
      )}
    </div>
  );
}
