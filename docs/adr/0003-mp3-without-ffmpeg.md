# ADR-0003: MP3 recordings with lamejs in a worker thread

Status: accepted · 2026-12-09

## Context
The cassette deck saves every recording as an MP3 at 320 kbit/s. macOS itself can only read MP3, not write it
(AVFoundation encodes AAC, not MP3), and the app should not require ffmpeg (StR-2).

## Options
1. Put an ffmpeg binary into the app bundle (~80 MB, GPL/LGPL depending on the build, its own update care).
2. AAC (`.m4a`), encoded via AVFoundation in a Swift helper.
3. **lamejs** (JavaScript port of LAME, LGPL-3.0) in the main process.

## Decision
Option 3, in a `worker_thread` of its own (`desktop/mp3-worker.js`), package `@breezystack/lamejs`
(a maintained fork that fixes bugs of `lamejs` 1.2.1 under Node).

## Reasons
- MP3 plays everywhere; “Insert a saved recording” loads the files back onto a cassette.
- No extra binary; the worker keeps the main process free, which also passes on the audio data for “Mac sound” (NFR-4).
- LGPL-3.0 allows distribution in an MIT-licensed app: the library lies unchanged as source in a folder of its own in
  the app bundle and can be replaced; notice in [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md).

## Consequences
- lamejs is slower than native LAME, but manages 320 kbit/s stereo many times faster than real time.
