# Pheasant hunt

A browser game for up to three players with voice chat. Phones connect directly to each other with WebRTC.

Serve this folder over https. No build step.

## Test

`tests/two-players.mjs` opens the game as two separate players (Chrome and the Safari engine), has them join one lobby, start a hunt together, talk and send a message. GitHub runs it on every push, with direct links on and off.

Uses three.js and PeerJS (both MIT).
