---
"@hekana/sneferu-core": minor
"@hekana/sneferu-components": minor
---

New `<hk-video>` and `<hk-map>` tags. `hk-video` plays a YouTube link (through youtube-nocookie.com), a Vimeo link (with do-not-track) or a video file, in a lazy frame with a fixed aspect ratio; only the provider's id is read and the player address is rebuilt from it. `hk-map` shows one point from OpenStreetMap with no API key, a marker, an optional address and an "open in maps" link. Core exports `parseVideoUrl` and `MEDIA_EMBED_HOSTS` (the hosts a storefront CSP needs in `frame-src`).
