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

- The existing production database still records authenticated participants only until the prepared migration is approved and applied.
- After migration, a match with at least one authenticated player will retain both player rows, guest display names and the winner flag.
- Pong leaderboard totals include completed matches and authenticated players only.
- Snake leaderboard keeps its existing highest individual record rule.
- Friend search, incoming/outgoing requests, accept, decline and cancel flows.
- Direct online Pong invitations to accepted friends, delivered to their active multiplayer session.
- Guest participant names and winner flags are included in the prepared schema migration; authenticated match histories can show guest opponents.
- A local Prisma migration is prepared but intentionally not applied to Neon; production migration requires explicit approval.
- Match history requires an authenticated session and a connected database.

## Next steps

1. Apply the prepared friends and guest-results migration to Neon after approval.
2. Add persisted achievements and a medal catalog.
3. Add API-level tests for friend requests, match statistics and public-profile privacy.
4. Improve reconnect handling, presence and multiplayer match integrity.
