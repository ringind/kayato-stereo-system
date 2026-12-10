// FR-32: the logo on every front can be exchanged under ⚙ Einstellungen; the user's own logo is put back afterwards
async T => {
  const keep = localStorage.getItem('kayato.logo');
  try {
    T.check('Standardlogo ist KAYATO', Logo.src() === Logo.DEF && /kayato-badge/.test(Logo.DEF) || Logo.own(), Logo.src().slice(0, 40));
    const imgs = () => [...document.querySelectorAll('img.badge, #lidBadge img')];
    T.check('Logo auf allen Fronten, auch Z-5500 und Haube', imgs().length >= 10 && !!document.querySelector('#zs img.badge') && !!document.querySelector('#lidBadge img'), imgs().length);
    T.check('Jedes Logo-Bild zeigt das Gerätelogo', imgs().every(i => i.getAttribute('src') === Logo.src()));
    // a picture larger than allowed, with transparency: scaled to at most 1040 px wide, kept as WebP
    const c = document.createElement('canvas'); c.width = 2080; c.height = 320;
    const g = c.getContext('2d'); g.fillStyle = '#ddd'; g.font = 'bold 200px sans-serif'; g.fillText('TEST', 40, 240);
    const file = new File([await new Promise(r => c.toBlob(r, 'image/png'))], 'test.png', { type: 'image/png' });
    const data = await Logo.read(file);
    const im = new Image(); im.src = data; await im.decode();
    T.check('Eigenes Bild wird verkleinert', /^data:image\/webp/.test(data) && im.naturalWidth === 1040 && im.naturalHeight === 160, im.naturalWidth + ' x ' + im.naturalHeight);
    Logo.set(data);
    T.check('Eigenes Logo überall gezeigt und gespeichert', imgs().every(i => i.src === data) && Logo.own() && JSON.parse(localStorage.getItem('kayato.logo')) === data);
    let bad = null; try { await Logo.read(new File(['kein Bild'], 'x.png', { type: 'image/png' })); } catch (e) { bad = e; }
    T.check('Unlesbares Bild wird abgelehnt', !!bad);
    Logo.set(null);
    T.check('Zurück zum Standardlogo', !Logo.own() && imgs().every(i => i.getAttribute('src') === Logo.DEF));
    // the settings menu offers it
    $('#setBtn').click(); await T.w(100);
    T.check('Einstellungen: Gerätelogo wählbar', !!document.getElementById('logoPick') && /1040 × 160/.test(document.getElementById('logoPick').textContent));
    closePop();
  } finally {
    if (keep == null) localStorage.removeItem('kayato.logo'); else localStorage.setItem('kayato.logo', keep);
    Logo.apply();
  }
}
