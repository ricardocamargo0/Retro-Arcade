# Phase 5 - Player profile, leaderboards and achievements

## Implemented

- Internal player profile, available from desktop and mobile navigation without a page reload.
- Authenticated player identity and account creation date.
- Match count, accumulated points and best individual score.
- Last 20 online matches, including opponent when both players have accounts.
- Four starter achievements calculated from persisted statistics through one shared catalog used by private and public profiles.
- Automated unit tests for achievement thresholds, locked/unlocked states and immutable statistics (5 tests).
- Authenticated endpoint GET /api/matches/me with match history and aggregate statistics.
- Public Pong leaderboard endpoint GET /api/leaderboards/pong.
- Public player profiles at GET /api/profiles/:userId, linked from both global leaderboards.
- Public profiles expose display name, membership date and aggregate game statistics only; email and detailed match history remain private.
- Global leaderboard screen with Snake personal records and Pong accumulated match points.
- Loading, error, guest profile and empty-state UI.

## Rules and limitations

- Match persistence currently records authenticated participants only.
- If an opponent plays as a guest, the profile does not invent a win or loss result.
- Pong leaderboard totals include completed matches and authenticated players only.
- Snake leaderboard keeps its existing highest individual record rule.
- No database migration was created or executed. Existing Prisma models are reused.
- Match history requires an authenticated session and a connected database.

## Next steps

1. Persist achievements and build a medal catalog.
2. Add reliable match outcomes for guest opponents.
3. Add profile preferences and privacy controls (requires a database migration).
4. Add API-level tests for ranking, statistics and public-profile privacy; achievement rules already have unit coverage.
5. Improve reconnect handling and multiplayer match integrity.
