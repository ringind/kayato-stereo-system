// LIST on the CD player and the tape deck: shows every title of the disc / of the cassette side (only opens the lists, plays nothing).
async T => {
  if (CD.power && CD.disc && CD.toc && !CD.open) {
    $('#cdList').click(); // a long disc (a Spotify playlist of hundreds of titles) needs a moment to list
    let n = 0; for (let i = 0; i < 20 && n < CD.disc.tracks.length; i++) { await T.w(100); n = document.querySelectorAll('.pop button').length; }
    T.check('CD: ein Eintrag je Titel', n === CD.disc.tracks.length, [n, CD.disc.tracks.length]);
    closePop();
  } else T.check('CD: keine CD bereit, Liste nicht geprüft', true);
  if (Deck.power && Deck.cass) {
    $('#dkList').click(); await T.w(200);
    const n = document.querySelectorAll('.pop button').length, want = Math.max(1, Deck.starts().length);
    T.check('Deck: Liste dieser Seite geöffnet', n >= 1 && n >= want - 1, [n, want]);
    T.check('Deck: Titel mit Bandstelle', /bei \d+:\d\d/.test(document.querySelector('.pop button').textContent) || /leer/.test(document.querySelector('.pop button').textContent));
    closePop();
  } else T.check('Deck: keine Kassette, Liste nicht geprüft', true);
}
