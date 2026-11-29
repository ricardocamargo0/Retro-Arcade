# Phase 6 - WebRTC peer-to-peer multiplayer

## Implemented

- Shared `PeerSession` transport for future online games.
- Socket.IO remains responsible for authentication, matchmaking, room membership, friend invitations, WebRTC signaling and match-result confirmation.
- Pong gameplay traffic now travels between browsers through WebRTC DataChannels; the server no longer simulates the ball or relays paddle inputs and frame snapshots.
- The room creator hosts the Pong simulation. The other player sends input directly to the host; the host sends low-latency snapshots over an unordered, non-retransmitting channel.
- A separate reliable DataChannel carries the final match state.
- Both players submit the final score independently. The API persists the result only when the two submissions match and the score is valid.
- STUN is enabled by default. The API can issue time-limited TURN REST credentials when `TURN_URLS` and `TURN_SHARED_SECRET` are configured.

## TURN configuration

The project does not include or host a TURN relay. For networks where direct WebRTC connectivity is blocked, configure a coturn-compatible service:

- `TURN_URLS`: comma-separated `turn:` / `turns:` URLs.
- `TURN_SHARED_SECRET`: the coturn REST API shared secret. The API generates one-hour temporary credentials and never sends the shared secret to the browser.

Without these variables, clients use the public STUN server and direct connectivity only. Some restrictive NATs/firewalls will require TURN.

## Integrity and limitations

- The room creator is the simulation host, so a modified client could manipulate the game state.
- Comparing both players' submitted results prevents accidental mismatches and simple one-sided false reports, but is not a complete anti-cheat system.
- Strong competitive integrity would require deterministic replay validation, cryptographic match proofs, or an authoritative simulation.
- WebRTC attempts a direct peer connection first. When TURN is configured and direct connectivity fails, ICE can relay traffic through TURN.
- Every future online game should reuse `PeerSession`; game-specific messages and simulation remain inside the game implementation.
