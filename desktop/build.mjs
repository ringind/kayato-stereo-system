#!/usr/bin/env node
/* Builds "KAYATO Stereo System.app", the standalone macOS app (docs/adr/0005, docs/development.md).
   Steps: stage the app content -> compile the Swift helpers -> icon from the KAYATO logo -> @electron/packager
   -> Electron fuses -> code signature (Apple Development certificate, else or with --adhoc: ad hoc) -> check -> optionally a disk
   image and/or install.
   Usage (in desktop/):  npm run dist            builds into desktop/dist/
                         npm run dist:dmg        and makes desktop/dist/KAYATO Stereo System-<version>.dmg (for another Mac)
                         npm run dist:install    and copies the app to /Applications (else ~/Applications)
                         npm run dist:release    disk image signed ad hoc (no personal certificate in it), for a GitHub release
   Needs on the build Mac: Node.js and the Xcode Command Line Tools (swiftc). The finished app needs neither. */
import { packager } from '@electron/packager';
import { flipFuses, FuseVersion, FuseV1Options } from '@electron/fuses';
import { sign } from '@electron/osx-sign';
import { execFileSync } from 'child_process';
import { cpSync, mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { homedir } from 'os';

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..');
const dist = join(here, 'dist'), stage = join(dist, 'stage'), bin = join(dist, 'bin'), work = join(dist, 'work');
const pkg = JSON.parse(readFileSync(join(here, 'package.json'), 'utf8'));
const NAME = pkg.productName, ID = 'local.kayato.stereo'; // fixed: macOS ties the granted permissions to it (docs/adr/0004)
const run = (cmd, args, opt = {}) => execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'inherit'], ...opt }).toString().trim();
const step = t => console.log('▸ ' + t);

rmSync(dist, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
mkdirSync(stage, { recursive: true }); mkdirSync(bin); mkdirSync(work);

// 1. app content: main process, page under web/, the one runtime dependency
step('App-Inhalt zusammenstellen');
for (const f of ['main.js', 'preload.js', 'server.js', 'ha.js', 'mp3-worker.js']) cpSync(join(here, f), join(stage, f));
writeFileSync(join(stage, 'package.json'), JSON.stringify({ name: pkg.name, productName: NAME, version: pkg.version, description: pkg.description, main: 'main.js', dependencies: pkg.dependencies }, null, 2));
const WEB = ['index.html', 'yt.html', 'list.html', 'style.css', 'icon.svg', 'js', 'fonts', 'assets'];
for (const f of WEB) cpSync(join(root, f), join(stage, 'web', f), { recursive: true });
for (const d of Object.keys(pkg.dependencies)) cpSync(join(here, 'node_modules', d), join(stage, 'node_modules', d), { recursive: true });

// 2. Swift helpers: Mac sound tap and output switcher
step('Hilfsprogramme übersetzen (swiftc)');
// the tap uses Core Audio process taps, which exist from macOS 14.4 on (the app itself runs from 13)
for (const [src, out, os] of [['tap.swift', 'kayato-tap', '14.4'], ['outdev.swift', 'kayato-out', '13.0'], ['linein.swift', 'kayato-in', '13.0']])
  run('swiftc', ['-O', '-swift-version', '5', '-target', `arm64-apple-macos${os}`, join(here, src), '-o', join(bin, out)]);

// 3. icon from the KAYATO logo
step('App-Symbol aus assets/kayato-icon.webp');
const png = join(work, 'icon1024.png'), set = join(work, 'kayato.iconset'), icns = join(work, 'kayato.icns');
run('swift', [join(here, 'make-icon.swift'), join(root, 'assets', 'kayato-icon.webp'), png]);
mkdirSync(set);
for (const s of [16, 32, 128, 256, 512]) {
  run('sips', ['-z', String(s), String(s), png, '--out', join(set, `icon_${s}x${s}.png`)]);
  run('sips', ['-z', String(2 * s), String(2 * s), png, '--out', join(set, `icon_${s}x${s}@2x.png`)]);
}
run('iconutil', ['-c', 'icns', set, '-o', icns]);

// 4. package
step('Paketieren (@electron/packager)');
const electronVersion = JSON.parse(readFileSync(join(here, 'node_modules', 'electron', 'package.json'), 'utf8')).version;
const [appDir] = await packager({
  dir: stage, out: dist, name: NAME, platform: 'darwin', arch: 'arm64', electronVersion, overwrite: true, prune: false,
  icon: icns, appBundleId: ID, appCategoryType: 'public.app-category.music', appVersion: pkg.version, buildVersion: pkg.version,
  appCopyright: 'Privates Projekt, nicht zur Weitergabe.',
  asar: { unpack: '{mp3-worker.js,**/node_modules/@breezystack/**}' }, // workers run from real files
  extraResource: [bin, icns],
  extendInfo: {
    LSMinimumSystemVersion: '13.0',
    NSAudioCaptureUsageDescription: 'Der Ton der anderen Mac-Apps (auch Spotify) läuft über Verstärker und Equalizer der Anlage und kann aufgenommen werden.',
    NSMicrophoneUsageDescription: 'Die Anlage liest den Ton der anderen Mac-Apps über ein Audiogerät des Systems ein und spielt am A-676 AUX den Eingang der Soundkarte.',
    NSLocalNetworkUsageDescription: 'Die App steuert Hi-Fi-Geräte über Home Assistant im Heimnetz (Steckdose, Infrarot).',
    NSHumanReadableCopyright: 'Privates Projekt, nicht zur Weitergabe.'
  }
});
const app = join(appDir, NAME + '.app');
// licences of Electron and Chromium go into the app itself (THIRD_PARTY_NOTICES.md)
mkdirSync(join(app, 'Contents', 'Resources', 'Licenses'));
for (const f of ['LICENSE', 'LICENSES.chromium.html']) cpSync(join(appDir, f), join(app, 'Contents', 'Resources', 'Licenses', f === 'LICENSE' ? 'LICENSE.electron' : f));
cpSync(join(root, 'THIRD_PARTY_NOTICES.md'), join(app, 'Contents', 'Resources', 'Licenses', 'THIRD_PARTY_NOTICES.md'));
cpSync(join(root, 'fonts', 'OFL.txt'), join(app, 'Contents', 'Resources', 'Licenses', 'Fonts-OFL.txt'));

// 5. fuses: no Node mode, no NODE_OPTIONS, no inspector; only the checked app archive is loaded
step('Electron-Fuses setzen');
await flipFuses(app, {
  version: FuseVersion.V1, resetAdHocDarwinSignature: true,
  [FuseV1Options.RunAsNode]: false,
  [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
  [FuseV1Options.EnableNodeCliInspectArguments]: false,
  [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
  [FuseV1Options.OnlyLoadAppFromAsar]: true,
  [FuseV1Options.GrantFileProtocolExtraPrivileges]: false, // the page comes over http from the app's own service, never file://
  [FuseV1Options.EnableCookieEncryption]: false // would ask for keychain access; the app keeps no login in cookies
});

// 6. signature: own Apple Development certificate (stable identity, permissions survive rebuilds), else ad hoc
const ids = run('security', ['find-identity', '-v', '-p', 'codesigning']);
const identity = process.argv.includes('--adhoc') ? '-' : (ids.match(/"(Apple Development:[^"]+)"/) || [])[1] || '-';
step('Signieren: ' + (identity === '-' ? 'ad hoc' + (process.argv.includes('--adhoc') ? '' : ' (kein „Apple Development“-Zertifikat gefunden)') : identity.replace(/\(.*?\)|\S+@\S+/g, '').trim() + ' …'));
const ent = join(here, 'entitlements.plist');
await sign({ app, identity, platform: 'darwin', identityValidation: identity !== '-', preAutoEntitlements: false,
  optionsForFile: () => ({ hardenedRuntime: true, entitlements: ent, timestamp: 'none' }) }); // no Apple timestamp: only needed for notarization

// 7. check
step('Prüfen');
run('codesign', ['--verify', '--deep', '--strict', app]);
for (const b of ['kayato-tap', 'kayato-out', 'kayato-in']) if (!existsSync(join(app, 'Contents', 'Resources', 'bin', b))) throw new Error(b + ' fehlt');
const size = run('du', ['-sh', app]).split('\t')[0];
console.log(`✓ ${app} (${size}, Version ${pkg.version}, Electron ${electronVersion})`);

// 8. disk image for another Mac: the app and a link to /Applications (drag to install), compressed, signed
if (process.argv.includes('--dmg')) {
  const dmg = join(dist, `${NAME}-${pkg.version}.dmg`), src = join(work, 'dmg');
  step('Disk-Image erstellen: ' + dmg.split('/').pop());
  mkdirSync(src);
  run('ditto', [app, join(src, NAME + '.app')]);
  run('ln', ['-s', '/Applications', join(src, 'Programme')]);
  run('hdiutil', ['create', '-volname', NAME, '-srcfolder', src, '-fs', 'APFS', '-format', 'ULFO', '-ov', dmg]);
  if (identity !== '-') run('codesign', ['--sign', identity, '--identifier', ID + '.dmg', '--timestamp=none', dmg]);
  run('hdiutil', ['verify', dmg]);
  console.log(`✓ ${dmg} (${run('du', ['-h', dmg]).split('\t')[0]})`);
}

// 9. install
if (process.argv.includes('--install')) {
  let dest = '/Applications';
  try { run('test', ['-w', dest]); } catch (e) { dest = join(homedir(), 'Applications'); mkdirSync(dest, { recursive: true }); }
  const target = join(dest, NAME + '.app');
  step('Installieren nach ' + target);
  rmSync(target, { recursive: true, force: true });
  run('ditto', [app, target]);
  try { run('/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister', ['-f', target]); } catch (e) {}
  console.log('✓ installiert: ' + target);
}
