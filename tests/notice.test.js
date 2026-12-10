// Short message after saving a profile: appears at the bottom, is read out (role status) and goes away by itself.
// Saving itself is not run here, so the user's profiles stay untouched.
async T => {
  notice('Profil „Test“ gespeichert', 400);
  const n = $('#notice');
  T.check('Meldung erscheint mit Text', n && n.classList.contains('show') && n.textContent === 'Profil „Test“ gespeichert');
  T.check('Wird vorgelesen (role status)', n.getAttribute('role') === 'status');
  await T.w(800);
  T.check('Verschwindet von selbst', !n.classList.contains('show'));
  // questions are menus in the page (a system dialog would halt the main process and the radio stream)
  let p = askYes($('#setBtn'), 'Testfrage?', 'Ja'); await T.w(50);
  T.check('Frage erscheint als Menü in der App', !!document.querySelector('.pop') && /Testfrage/.test(document.querySelector('.pop').textContent));
  [...document.querySelectorAll('.pop button')].find(b => b.textContent === 'Ja').click();
  T.check('Ja beantwortet mit ja', await p === true);
  p = askYes($('#setBtn'), 'Testfrage?', 'Ja'); await T.w(50); closePop();
  T.check('Woanders geklickt: nein', await p === false);
}
