// FR-30: own MP3 files on the PL-333 show the cover picture from their ID3 tag on the label and the sleeve.
// Builds a small MP3-like file with an ID3v2.3 APIC frame in memory; the turntable is left as it was (keep is not called).
async T => {
  const keep = { rec: TT.rec };
  try {
    const c = document.createElement('canvas'); c.width = c.height = 8; c.getContext('2d').fillRect(0, 0, 8, 8);
    const png = new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/png'))).arrayBuffer());
    const enc = s => [...s].map(ch => ch.charCodeAt(0));
    const frame = (id, body) => { const n = body.length; return [...enc(id), n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255, 0, 0, ...body]; };
    const apic = frame('APIC', [0, ...enc('image/png'), 0, 3, ...enc('Cover'), 0, ...png]);
    const tit = frame('TIT2', [0, ...enc('Probe')]);
    const tags = [...tit, ...apic], sz = tags.length;
    const id3 = [0x49, 0x44, 0x33, 3, 0, 0, (sz >> 21) & 127, (sz >> 14) & 127, (sz >> 7) & 127, sz & 127, ...tags];
    const f = new File([new Uint8Array(id3), new Uint8Array(64)], 'probe.mp3', { type: 'audio/mpeg' });
    const pic = await fileCover(f);
    T.check('Cover aus dem ID3-Tag gelesen', !!pic && pic.type === 'image/png' && pic.size === png.length, pic && [pic.type, pic.size, png.length].join(' '));
    T.check('Ohne ID3-Tag: kein Cover', (await fileCover(new File([new Uint8Array(64)], 'x.mp3'))) === null);
    const lp = TT.fileLP([{ title: 'Probe', artist: 'Band', dur: 30, buf: null, key: 'file:probe.mp3:1', pic }]);
    T.check('Datei-Platte bekommt das Cover', !!lp.cover && TT.coverUrl(lp.cover) === lp.cover, lp.cover);
    T.check('Fremde blob-Adressen werden nicht gezeigt', TT.coverUrl('blob:' + location.origin + '/00000000-0000-0000-0000-000000000000') === '');
    TT.rec = lp; TT.drawRecord();
    T.check('Cover auf Etikett und Hülle', $('#ttRec').innerHTML.includes(lp.cover) && [...document.querySelectorAll('#ttSleeve image')].some(i => i.getAttribute('href') === lp.cover));
  } finally { TT.rec = keep.rec; TT.drawRecord(); }
}
