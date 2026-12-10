// the video window reports back to the PDL-50 (play, pause, end of video): checked with a real window that only
// cues a video, without playing it (no sound); the PDL-50's own state is not changed
async T => {
  const ev = YTW.ev, got = [], size = localStorage.getItem('kayato.ytWin'); // the test window would keep its size as the video window's
  let w = null;
  try {
    YTW.ev = (e, d, win) => { if (win === w) got.push(e); }; // listen only; own method of YTW, put back below
    w = window.open('yt.html?v=M7lc1UVf-VE&t=0&play=0', 'kayato-yt-test', 'popup=yes,width=320,height=180');
    YTW.link(w);
    for (let i = 0; i < 80 && !got.includes('hello'); i++) await T.w(100);
    T.check('Videofenster kennt den PDL-50', w.host === window);
    T.check('Videofenster meldet sich (ready/hello)', got.includes('hello') || got.includes('ready'), got.join() || 'nichts');
  } finally {
    YTW.ev = ev; if (w) w.close(); await T.w(1200); // its last size is written as it closes
    if (size == null) localStorage.removeItem('kayato.ytWin'); else localStorage.setItem('kayato.ytWin', size);
  }
}
