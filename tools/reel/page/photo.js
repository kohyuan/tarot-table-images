// 写真のカードのリールの画面（params に photo があるとき。2027/1/3〜）。中身は params.js の window.PARAMS から読む。
// 流れ：一枚の写真 → その写真の話 → 「これを引いたあなたへ」の一言 → 写真がカードになる（表 → めくって裏の話 → 表）→ 呼びかけ
// 時間割は固定（22.5秒）。音は ../audio/photo.m4a を、書き出しの道具が重ねる。
(function () {
  const P = window.PARAMS;
  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  // 改行を入れて渡された文は、その行のまま出す（1行が枠より長いときは文字を小さくし、それでも収まらなければ折り返す）
  const br = s => String(s ?? '').split('\n').map(l => `<span class="ln">${esc(l)}</span>`).join('<br>');
  const T = {
    top: P.top || 'この写真が、一枚のカードになります',
    preStory: 'この写真の話', preWord: 'これを引いたあなたへ', preBack: 'このカードの話',
    title: P.title || '', story: P.story, word: P.word, by: P.name ? '作った人　' + P.name : '',
    call1: P.call || 'あなたの写真でも、\nカードを作ります',
    call2: P.call_how || '写真と、その写真の話と、一言を\nメッセージで送ってください',
  };
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const pr = (t, a, b) => clamp((t - a) / (b - a));
  const lerp = (a, b, p) => a + (b - a) * p;
  const eo = p => 1 - Math.pow(1 - p, 3);
  const eio = p => (p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  const body = document.body;
  const el = (cls, html = '') => { const e = document.createElement('div'); e.className = 'abs ' + cls; e.innerHTML = html; body.appendChild(e); return e; };
  const show = (e, op, x, y, s = 1, extra = '') => { e.style.opacity = op.toFixed(3); e.style.transform = `translate(${x}px,${y}px) scale(${s}) ${extra}`; };
  const fade = (e, op, dy = 0) => { e.style.opacity = op.toFixed(3); e.style.translate = `0 ${dy.toFixed(1)}px`; };

  // —— 時間 ——
  const STORY0 = 3.0, WORD0 = 8.2, CARD0 = 12.6, FLIP1 = 14.7, FLIP2 = 16.7, CALL0 = 17.9, DUR = 22.5;
  const FL = .55;   // めくるのにかける秒数

  // —— 部品 ——
  const CW = 840, CH = 1365, BIGY = 1010, CARDY = 980, CARDS = .8, ENDY = 650, ENDS = .56;
  const halo = el('halo');
  const card = el('card');
  const pos = P.focus ? ` style="object-position:${esc(P.focus)}"` : '';
  card.innerHTML =
    `<div class="side front"><img class="pic" src="${P.photo_url}"${pos}><div class="tone"></div><div class="veil"></div><div class="shade"></div>` +
    `<div class="ftxt txt"><div class="pre">${T.preWord}</div><div class="w">${br(T.word)}</div></div><div class="line"></div>` +
    `<div class="over story txt"><div class="pre">${T.preStory}</div>${T.title ? `<div class="ttl">${br(T.title)}</div><div class="rule"></div>` : ''}<div class="mem">${br(T.story)}</div></div>` +
    `<div class="over word txt"><div class="pre">${T.preWord}</div><div class="w">${br(T.word)}</div></div><div class="sheen"></div></div>` +
    `<div class="side back"><img class="pic" src="${P.photo_url}"${pos}><div class="dark"></div><div class="line"></div>` +
    `<div class="btxt txt"><div class="pre">${T.preBack}</div>${T.title ? `<div class="ttl">${br(T.title)}</div><div class="rule"></div>` : ''}<div class="mem">${br(T.story)}</div>${T.by ? `<div class="by">${esc(T.by)}</div>` : ''}</div></div>`;
  const q = s => card.querySelector(s);
  const front = q('.front'), back = q('.back'), pic = q('.front .pic'), veil = q('.veil'), shade = q('.shade'), ftxt = q('.ftxt'), line = q('.front .line'), sheen = q('.sheen');
  const story = q('.story'), word = q('.word'), btxt = q('.btxt');
  const storyParts = [...story.children], wordParts = [...word.children];
  const top = el('top', `<span>${esc(T.top)}</span>`);
  const call = el('call', `<div class="c1 txt">${br(T.call1)}</div><div class="c2 txt">${br(T.call2)}</div>`), c1 = call.children[0], c2 = call.children[1];
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const motes = Array.from({ length: 26 }, () => ({ e: el('mote'), a: rnd() * 6.283, r: 330 + rnd() * 300, sp: 30 + rnd() * 60, s: .5 + rnd() * .9, ph: rnd() * 6.28, d: rnd() * 1.2 }));

  function render(t) {
    // カードの大きさと場所：大きな写真 → カード → 終わりは上へ
    const toCard = eio(pr(t, CARD0, CARD0 + .9)), toEnd = eio(pr(t, CALL0, CALL0 + .8));
    const s = lerp(lerp(1, CARDS, toCard), ENDS, toEnd), y = lerp(lerp(BIGY, CARDY, toCard), ENDY, toEnd);
    // めくる（表 → 裏 → 表）
    const f1 = pr(t, FLIP1, FLIP1 + FL), f2 = pr(t, FLIP2, FLIP2 + FL);
    const fl = f1 > 0 && f1 < 1 ? f1 : f2 > 0 && f2 < 1 ? f2 : 0;
    const kx = fl ? Math.max(.002, Math.abs(Math.cos(Math.PI * fl))) : 1;
    const isBack = t >= FLIP1 + FL / 2 && t < FLIP2 + FL / 2;
    front.style.opacity = isBack ? 0 : 1; back.style.opacity = isBack ? 1 : 0;
    show(card, 1, 540 - CW / 2, y - CH / 2, s, `scaleX(${kx.toFixed(3)})`);
    // 写真は、最初の間だけゆっくり寄る
    pic.style.transform = `scale(${(1.06 - .06 * eo(pr(t, 0, CARD0 + .9))).toFixed(4)})`;
    // 話と一言を読ませる間は、写真を暗くする
    const v = eio(pr(t, STORY0 - .1, STORY0 + .6)) * (1 - eio(pr(t, CARD0 - .3, CARD0 + .5)));
    veil.style.opacity = v.toFixed(3);
    storyParts.forEach((e, n) => { const a = STORY0 + .5 + .45 * n; fade(e, pr(t, a, a + .5) * (1 - pr(t, WORD0 - .5, WORD0)), (1 - eo(pr(t, a, a + .6))) * 18); });
    wordParts.forEach((e, n) => { const a = WORD0 + .2 + .6 * n; fade(e, pr(t, a, a + .6) * (1 - pr(t, CARD0 - .3, CARD0 + .2)), (1 - eo(pr(t, a, a + .7))) * 18); });
    // カードの仕上げ（金の線、下の暗い帯、一言）
    const chrome = pr(t, CARD0 + .5, CARD0 + 1.1);
    line.style.opacity = chrome.toFixed(3); shade.style.opacity = chrome.toFixed(3); ftxt.style.opacity = pr(t, CARD0 + .8, CARD0 + 1.4).toFixed(3);
    const su = pr(t, CARD0 + 1.1, CARD0 + 1.9); sheen.style.opacity = su > 0 && su < 1 ? 1 : 0; sheen.style.transform = `translateX(${lerp(-110, 110, eio(su))}%)`;
    const hu = eo(pr(t, CARD0 + .6, CARD0 + 1.4)) * (1 - .55 * toEnd);
    show(halo, hu * .85, 540 - 650, y - 650, .7 + .3 * hu);
    motes.forEach(m => { const u = t - CARD0 - .9 - m.d; if (u <= 0 || t >= CALL0) { m.e.style.opacity = 0; return; }
      const my = CARDY + Math.sin(m.a) * m.r * 1.1 - u * m.sp, mx = 540 + Math.cos(m.a) * m.r * .85 + Math.sin(u * 1.2 + m.ph) * 14;
      show(m.e, clamp(u / .5) * (.35 + .65 * Math.abs(Math.sin(u * 2 + m.ph))) * .85 * (1 - pr(t, CALL0 - .5, CALL0)), mx, my, m.s); });
    // 上の一文は、最初のコマから呼びかけの手前まで
    show(top, 1 - pr(t, CALL0 - .2, CALL0 + .3), 0, 196);
    // 呼びかけ
    show(call, 1, 0, 1130);
    fade(c1, pr(t, CALL0 + .6, CALL0 + 1.1), (1 - eo(pr(t, CALL0 + .6, CALL0 + 1.2))) * 16);
    fade(c2, pr(t, CALL0 + 1.7, CALL0 + 2.2), (1 - eo(pr(t, CALL0 + 1.7, CALL0 + 2.3))) * 16);
  }
  window.DUR = DUR; window.render = render;

  // 文の大きさを、枠に収まるように合わせる（幅と高さの両方を見る）
  function fit(box, maxH, targets) {
    const n = Math.max(...targets.map(x => x[1].length)), lns = [...box.querySelectorAll('.ln')];
    const size = i => targets.forEach(([e, sizes]) => { if (e) e.style.fontSize = sizes[Math.min(i, sizes.length - 1)] + 'px'; });
    size(n - 1);   // 一番小さくしても横に収まらない行は、最初から折り返す
    lns.forEach(l => { if (l.offsetWidth > box.clientWidth) { l.style.whiteSpace = 'normal'; l.style.display = 'inline'; } });
    for (let i = 0; i < n; i++) { size(i); if (box.scrollHeight <= maxH && lns.every(l => l.offsetWidth <= box.clientWidth)) return true; }
    return false;
  }
  let FIT = {};
  window.CHECK = () => FIT;
  const ALL = Object.values(T).join('');
  Promise.all([
    document.fonts.load("500 40px 'Zen Old Mincho'", ALL), document.fonts.load("700 40px 'Zen Old Mincho'", ALL), document.fonts.load("500 40px 'Zen Kaku Gothic New'", ALL),
    ...[...document.images].map(i => i.decode()),
  ]).then(() => {
    FIT = {
      story: fit(story, 1100, [[story.querySelector('.ttl'), [76, 70, 64, 58]], [story.querySelector('.mem'), [50, 47, 44, 41]]]),
      word: fit(word, 900, [[word.querySelector('.w'), [74, 68, 62, 56, 50]]]),
      front: fit(ftxt, 520, [[ftxt.querySelector('.w'), [54, 50, 46, 42, 38]]]),
      back: fit(btxt, 1150, [[btxt.querySelector('.ttl'), [62, 58, 54, 50]], [btxt.querySelector('.mem'), [42, 40, 38, 36]]]),
      call: fit(call, 620, [[c1, [70, 64, 58, 52]], [c2, [44, 41, 38]]]),
      top: (() => { for (const fs of [52, 48, 44, 40, 36]) { top.style.fontSize = fs + 'px'; if (top.firstChild.offsetWidth <= 980) return true; } return false; })(),
    };
    render(0); window.READY = true;
  }).catch(e => { window.FAIL = String(e && e.message || e); });
})();
