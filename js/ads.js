// 북적 — the one place where ads plug in.
// The game only ever asks "is there an ad network?", "show a rewarded ad: did the player watch it
// to the end?" and "show a full-screen ad between alleys". With no network connected nothing is
// available and every ad button stays hidden.
//
//   ?ads=test   turns on a stand-in: a labelled card that counts down instead of an ad. It is
//               not an ad and earns nothing; it is how the reward flows are tried out.
//   ?ads=off    turns the stand-in back off.
//
// The real network is Google's Ad Placement API (AdSense for HTML5 games). It starts by itself
// once CONFIG.adsenseClient holds a publisher id.
import { CONFIG } from './config.js';

const KEY = 'bukjeok.adtest';
const LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);

function testProvider() {
  let box = null, text = null, count = null, close = null;
  const build = () => {
    if (box) return;
    box = document.createElement('div'); box.className = 'ad-test';
    const card = document.createElement('div'); card.className = 'ad-card';
    const tag = document.createElement('span'); tag.className = 'ad-tag'; tag.textContent = '시험용';
    text = document.createElement('b');
    count = document.createElement('p');
    close = document.createElement('button'); close.className = 'btn';
    card.append(tag, text, count, close); box.append(card);
    document.getElementById('app').append(box);
  };
  const show = (title, seconds, canSkip) => new Promise((resolve) => {
    build();
    let left = seconds;
    const paint = () => { count.textContent = left > 0 ? `${left}초 남았어요` : '끝까지 봤어요'; };
    const done = (ok) => { clearInterval(timer); close.onclick = null; box.classList.remove('on'); resolve(ok); };
    const timer = setInterval(() => {
      left -= 1; paint();
      if (left <= 0) { clearInterval(timer); close.hidden = false; close.textContent = '닫기'; }
    }, 1000);
    text.textContent = title;
    close.hidden = !canSkip; close.textContent = '건너뛰기';
    close.onclick = () => done(left <= 0);
    paint();
    box.classList.add('on');
  });
  return {
    name: 'test',
    sound() {},
    rewarded: () => show('여기에 보상형 광고가 나옵니다', 3, true),
    interstitial: () => show('여기에 전면 광고가 나옵니다', 2, false).then(() => true),
  };
}

function adsenseProvider(client, hooks) {
  let failed = false;
  window.adsbygoogle = window.adsbygoogle || [];
  const push = (o) => window.adsbygoogle.push(o);
  const s = document.createElement('script');
  s.async = true; s.crossOrigin = 'anonymous';
  s.setAttribute('data-ad-frequency-hint', '120s');
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
  s.onerror = () => { failed = true; };          // blocked or offline: every request then answers "no ad"
  document.head.append(s);
  push({ preloadAdBreaks: 'on', sound: 'on' });

  // adBreakDone is always the last call once the script runs; the timer covers the case where it never does.
  const ask = (options, shown) => new Promise((resolve) => {
    if (failed) { resolve(false); return; }
    let started = false, settled = false;
    const finish = (ok) => { if (!settled) { settled = true; clearTimeout(timer); resolve(ok); } };
    const timer = setTimeout(() => { if (!started) finish(false); }, 6000);
    push({
      ...options,
      beforeAd: () => { started = true; hooks.pause(); },
      afterAd: () => hooks.resume(),
      adBreakDone: () => finish(shown()),
    });
  });
  return {
    name: 'adsense',
    sound(on) { push({ sound: on ? 'on' : 'off' }); },
    rewarded(name) {
      let viewed = false;
      return ask({
        type: 'reward', name,
        beforeReward: (showAdFn) => showAdFn(),      // the player has already pressed the game's own "watch an ad" button
        adDismissed: () => {},
        adViewed: () => { viewed = true; },
      }, () => viewed);
    },
    interstitial(name) { return ask({ type: 'next', name }, () => true); },
  };
}

export const Ads = {
  provider: null,
  hooks: { pause() {}, resume() {} },      // the app mutes itself while an ad plays

  init() {
    let flag = null;
    try {
      const q = new URLSearchParams(location.search).get('ads');
      if (q === 'test') localStorage.setItem(KEY, '1');
      if (q === 'off') localStorage.removeItem(KEY);
      flag = localStorage.getItem(KEY);
    } catch { /* storage unavailable */ }
    // Once a real network is set, the stand-in only works on a local address, so players cannot swap ads for it.
    if (flag === '1' && (LOCAL || !CONFIG.adsenseClient)) this.provider = testProvider();
    else if (CONFIG.adsenseClient) this.provider = adsenseProvider(CONFIG.adsenseClient, this.hooks);
  },

  get ready() { return !!this.provider; },
  get test() { return !!this.provider && this.provider.name === 'test'; },
  sound(on) { this.provider?.sound(on); },

  // Resolves true only when the player watched to the end.
  async rewarded(placement) {
    if (!this.provider) return false;
    try { return !!(await this.provider.rewarded(placement)); } catch { return false; }
  },
  // A full-screen ad at a natural break. Resolves when the game may go on, ad or no ad.
  async interstitial(placement) {
    if (!this.provider) return false;
    try { return !!(await this.provider.interstitial(placement)); } catch { return false; }
  },
};
