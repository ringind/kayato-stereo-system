# ADR-0006: YouTube only through the official IFrame player

Status: accepted · 2026-12-08

## Context
The PDL-50 should play YouTube videos with cue, A-B loop and tempo. Pitch shifting and the path through amplifier and
equalizer were wanted as well.

## Decision
Only the official YouTube IFrame Player in a window of its own (`yt.html`). Control through its API
(playback, seeking, `setPlaybackRate`, `setVolume`). No capturing, separating or changing of the sound,
no downloading. Titles via oEmbed, search only with your own key for the YouTube Data API.

## Reasons
The YouTube API Services Terms and Developer Policies forbid separating the sound from the picture or changing it,
and downloading content.

## Consequences
- KEY/FINE are disabled with YouTube; the sound does not run through the stack.
- The Core Audio tap (`kayato-tap`) excludes the app's own process tree, so the video window too.
