// ⚙ → IR control → Delete the token: confirmed by a second click on the same key, inside the settings (they stay open).
// HA.io is replaced by a stand-in: the real token is never touched.
async T => {
  const keep = { io: HA.io, cfg: HA.cfg, err: HA.err, power: HA.power }, calls = [];
  try {
    HA.io = { ...keep.io, set: async v => { calls.push(v); return { ...(keep.cfg || {}), hasToken: false }; } };
    $('#setBtn').click(); await T.w(200);
    const pop = document.querySelector('.pop'), del = pop && [...pop.querySelectorAll('button')].find(b => b.textContent === _t('Delete the token'));
    if (!del) T.skip('IR control only in the Mac app');
    del.click(); await T.w(100);
    T.check('first click: nothing deleted, asks for a second click', calls.length === 0 && del.textContent === _t('Click again to delete') && del.classList.contains('warn'), del.textContent);
    T.check('settings stay open', document.querySelector('.pop') === pop);
    del.click(); await T.w(100);
    T.check('second click: token deleted (empty token sent)', calls.length === 1 && calls[0].token === '', calls);
    T.check('settings still open, message shown', document.querySelector('.pop') === pop && pop.textContent.includes(_t('Token deleted. Paste a new one above and press Save.')));
    T.check('old error cleared', HA.err === null);
    const tok = document.getElementById('ha-' + _t('Access token').replace(/\W/g, ''));
    T.check('token field ready for a new one', !!tok && !tok.disabled && !tok.readOnly && tok.placeholder === _t('none stored yet'), tok && tok.placeholder);
  } finally { HA.io = keep.io; HA.cfg = keep.cfg; HA.err = keep.err; HA.power = keep.power; closePop(); HA.ui(); }
}
