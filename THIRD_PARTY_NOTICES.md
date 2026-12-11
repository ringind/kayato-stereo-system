# Third-party components and licences

The project's own code is under the [MIT License](LICENSE). This list records which third-party components the app contains and under which licence.

## Contained in the app

| Component | Version | Licence | What for |
|---|---|---|---|
| Electron (with Chromium and Node.js) | 45.6.1 | MIT; Chromium and Node under their own licences (BSD-3-Clause and others, list in `KAYATO Stereo System.app/Contents/Resources/Licenses/LICENSES.chromium.html`) | app runtime |
| @breezystack/lamejs (fork of lamejs, a port of LAME) | 1.2.7 | LGPL-3.0 (unchanged and contained as source in the app, replaceable under `Contents/Resources/app.asar.unpacked/node_modules/@breezystack/lamejs`; source: <https://github.com/shijinyu/lamejs>) | MP3 encoding of the recordings |
| Fonts: Archivo Black, Archivo Narrow, Caveat, Cormorant Garamond, Marcellus, Michroma, Pinyon Script, Russo One, Share Tech Mono | Google Fonts, as of 2026-12 | SIL Open Font License 1.1 (`fonts/OFL.txt`) | front lettering |

## Only for building

| Component | Licence |
|---|---|
| @electron/packager | BSD-2-Clause |
| @electron/osx-sign | BSD-2-Clause |
| @electron/fuses | MIT |

## Third-party services (not contained, contacted at run time)

| Service | Terms |
|---|---|
| Spotify Web API and Web Playback SDK | Spotify Developer Terms; the user's own client ID |
| YouTube IFrame Player, oEmbed, Data API v3 | YouTube API Services Terms of Service and Developer Policies; Data API only with your own key |
| TuneIn (opml.radiotime.com) | unofficial interface |

## Trademarks

The name KAYATO and the standard logo (`assets/kayato-logo.png`, from it `assets/kayato-badge.webp` and `assets/kayato-icon.webp`)
were invented for this project and are under the MIT License with the rest of the project. Your own logo is set in the
app (⚙ Settings → Unit logo); it stays on your own Mac.

Pioneer and Logitech are trademarks of their owners. They are named only to describe which devices the optional IR
control can operate; the project is not affiliated with these companies. Spotify, YouTube, TuneIn and Home Assistant
are trademarks of their owners.
