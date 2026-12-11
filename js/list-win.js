'use strict';
/* The PDL-50's list in a window of its own (list.html, FR-18): drawn from the player in the main window (opener.LT),
   the playing title marked and kept in view, a click plays a title. The window only shows and asks; the player decides.
   Size and place are kept in localStorage (kayato.listWin).
   Electron gives this window no `opener`: the main window sets `host` (itself) and `player` (its LT) here
   (LT.listWin), so both must stay `var`. */
var host = null, player = null;
const $ = s => document.querySelector(s);
const LT = () => { try { return host && !host.closed ? player : null; } catch (e) { return null; } };
const fmt = s => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
I18n.apply();
let sig = '', cur = -1;
const keep = () => { try { localStorage.setItem('kayato.listWin', JSON.stringify({ x: screenX, y: screenY, w: innerWidth, h: innerHeight })); } catch (e) {} };

function draw() {
  const lt = LT();
  if (!lt) { if (host) window.close(); return; } // the stack is gone (before it called: wait)
  const l = lt.st.power ? lt.st.list : null;
  const s = l ? [l.name, l.tracks.length, l.tracks[0] && l.tracks[0].title, l.tracks.map(t => t.dur ? 1 : 0).join('')].join('|') : 'off:' + lt.st.power;
  if (s !== sig) { sig = s; cur = -1; build(lt, l); }
  mark(l ? lt.st.idx : -1, lt.playing);
}
function build(lt, l) {
  const ul = $('#list'), empty = $('#empty');
  ul.replaceChildren();
  $('#name').textContent = l ? l.name : 'PDL-50';
  $('#info').textContent = l ? _t.n(l.tracks.length, '{n} track', '{n} tracks') + (l.artist ? ' · ' + l.artist : '') : '';
  document.title = 'PDL-50 · ' + (l ? l.name : _t('Track list'));
  empty.hidden = !!(l && l.tracks.length);
  empty.textContent = !lt.st.power ? _t('The PDL-50 is off.') : _t('No list yet: choose PLAYLIST, ALBUM, SONG, FILE or YOUTUBE on the PDL-50.');
  if (!l) return;
  l.tracks.forEach((t, i) => {
    const li = document.createElement('li'), b = document.createElement('button');
    const n = document.createElement('span'); n.className = 'n'; n.textContent = i + 1 + '.';
    const tt = document.createElement('span'); tt.className = 't'; tt.textContent = t.title || t.yt || _t('Track {n}', { n: i + 1 });
    const d = document.createElement('span'); d.className = 'd'; d.textContent = t.dur ? fmt(t.dur) : '';
    b.append(n, tt, d); b.title = _t('Play: ') + tt.textContent;
    b.addEventListener('click', () => { // only if the player still holds this list (it may have changed meanwhile)
      const lt = LT(), now = lt && lt.st.power && lt.st.list;
      if (now && now.tracks.length === l.tracks.length && now.tracks[i] && now.tracks[i].title === t.title) { lt.go(i); draw(); }
    });
    li.append(b); ul.append(li);
  });
}
function mark(i, playing) {
  const items = $('#list').children;
  if (i === cur) { if (items[i]) items[i].querySelector('.n').textContent = (playing ? '▶ ' : '') + (i + 1) + '.'; return; }
  if (items[cur]) { items[cur].classList.remove('cur'); items[cur].querySelector('.n').textContent = cur + 1 + '.'; items[cur].removeAttribute('aria-current'); }
  cur = i;
  const li = items[i]; if (!li) return;
  li.classList.add('cur'); li.setAttribute('aria-current', 'true'); li.querySelector('.n').textContent = (playing ? '▶ ' : '') + (i + 1) + '.';
  li.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); // in view, without jumping away from where one scrolled to
}
draw();
setInterval(draw, 400);
setInterval(keep, 2000);
addEventListener('pagehide', keep);
