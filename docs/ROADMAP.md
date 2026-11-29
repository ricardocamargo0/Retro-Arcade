# Roadmap

- [x] Phase 0 - architecture and initial scaffold.
- [x] Phase 1 - neon visual identity, responsive layout and navigation.
- [x] Phase 2 - Snake, Pong and first playable game loop.
- [x] Phase 3 - authentication, persistence and records (validated on Render + Neon PostgreSQL).
- [x] Phase 4 - multiplayer rooms, friends/invites, reconnect/lifecycle hardening and P2P Pong flow confirmed.
- [x] Phase 5 - player profiles, match history, achievements, public profiles, friend requests and Pong leaderboard confirmed.
- [ ] Phase 6 - load testing, accessibility, security review and release readiness.

## Current Phase 6 focus

1. Strengthen authentication token separation and multiplayer room lifecycle.
2. Expand automated tests for security-sensitive and multiplayer logic.
3. Audit accessibility and responsive behavior across the game and account flows.
4. Run controlled load and production smoke tests without stressing the live service.
5. Fix findings, document operational limits and prepare release checks.

> The prepared Neon migration for guest match results/friendship data remains separate from code deployment and must only be applied after explicit approval.
