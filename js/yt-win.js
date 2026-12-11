'use strict';
/* The PDL-50's video window (yt.html): the official YouTube player (IFrame Player API), filling the window.
   The stack that opened the window steers it (play, pause, jump, speed, volume) and hears back from it;
   quality, subtitles and the rest stay in YouTube's own player menu. Size and place are kept for next time. */
I18n.apply(); // the loading line in the window's language
var W = { ready: false, player: null };
var host = null; // Electron gives this window no `opener`: the stack sets `host` itself (YTW.link), so it must stay a `var`
const tell = (ev, d) => { try { const h = host || opener; if (h && !h.closed && h.YTW) h.YTW.ev(ev, d, window); } catch (e) {} };
function onYouTubeIframeAPIReady() {
  const q = new URLSearchParams(location.search), id = q.get('v') || '', play = q.get('play') === '1';
  W.player = new YT.Player('p', {
    width: '100%', height: '100%', videoId: id,
    playerVars: { playsinline: 1, rel: 0, autoplay: play ? 1 : 0, start: Math.floor(+q.get('t') || 0), origin: location.origin, enablejsapi: 1 },
    events: {
      onReady: () => { W.ready = true; const m = document.getElementById('m'); if (m) m.remove(); tell('ready'); },
      onStateChange: e => {
        try { const d = W.player.getVideoData(); if (d && d.title) document.title = d.title + ' · PDL-50'; } catch (err) {}
        tell('state', e.data);
      },
      onPlaybackRateChange: e => tell('rate', e.data),
      onError: e => tell('error', e.data)
    }
  });
}
// size and place for next time (moving has no event of its own)
const keep = () => { try { localStorage.setItem('kayato.ytWin', JSON.stringify({ x: screenX, y: screenY, w: innerWidth, h: innerHeight })); } catch (e) {} };
addEventListener('resize', keep);
// every 2 s: size and place, and a sign of life, so a reloaded stack takes this window over again
setInterval(() => { keep(); if (W.ready) try { tell('hello', { id: W.player.getVideoData().video_id, state: W.player.getPlayerState() }); } catch (e) {} }, 2000);
addEventListener('pagehide', () => { keep(); tell('closed'); });
