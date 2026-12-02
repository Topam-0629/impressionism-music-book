// 3D 책 넘김 엔진
// index.html의 .page들을 순서대로 두 쪽씩 묶어 한 장(앞면·뒷면)으로 만들고,
// 장을 책등(가운데)을 축으로 회전시켜 넘긴다. 끌기·클릭·키보드·스와이프 지원.
(() => {
  const STUDENT = "2학년 4반 5번 박서빈"; // ← 여기에 반·번호·이름을 적으세요.

  const book = document.getElementById("book");
  const pages = [...book.querySelectorAll(".page")];
  const prevBtn = document.getElementById("prev");
  const nextBtn = document.getElementById("next");
  const indicator = document.getElementById("indicator");
  const hint = document.getElementById("hint");
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  document.querySelectorAll("[data-student]").forEach((el) => (el.textContent = STUDENT));

  // ── 손으로 찢은 종이 가장자리 ─────────────────────
  // 시드 고정 난수: 새로고침해도 같은 모양
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const r = (a) => (rnd() * 2 - 1) * a;

  // 네 변을 따라 들쭉날쭉한 점을 만든다. inset: 가장자리에서 안쪽으로 들어간 정도(%)
  function tornPolygon({ inset = 1.6, amp = 1.1, steps = 46, topOnly = false, out = 0 }) {
    const pts = [];
    const jag = (a) => r(a) + (rnd() < 0.18 ? r(a * 1.8) : 0); // 가끔 크게 찢김
    const e = inset - out;
    for (let i = 0; i <= steps; i++) pts.push([i / steps * 100, e + Math.abs(jag(amp))]);
    if (topOnly) { pts.push([100, 110], [0, 110]); }
    else {
      const s = Math.round(steps * 0.6);
      for (let i = 1; i <= s; i++) pts.push([100 - e - Math.abs(r(amp * 0.5)), i / s * 100]);
      for (let i = steps; i >= 0; i--) pts.push([i / steps * 100, 100 - e - Math.abs(jag(amp * 0.8))]);
      for (let i = s - 1; i >= 1; i--) pts.push([e + Math.abs(r(amp * 0.5)), i / s * 100]);
    }
    return `polygon(${pts.map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`).join(",")})`;
  }

  function tornLayer(el, opts) {
    const bg = document.createElement("span");
    bg.className = "torn-bg";
    bg.innerHTML = "<b></b><i></i>";
    const s0 = seed;
    bg.querySelector("i").style.clipPath = tornPolygon(opts);
    seed = s0; // 같은 모양을 조금 크게 → 하얀 종이 섬유 단면
    bg.querySelector("b").style.clipPath = tornPolygon({ ...opts, out: opts.topOnly ? 1.1 : 0.9, amp: (opts.amp ?? 1.1) * 1.15 });
    el.prepend(bg);
  }

  document.querySelectorAll(".torn").forEach((el) => tornLayer(el, { inset: 1.8, amp: 1.2 }));
  document.querySelectorAll(".page:not(.cover) .scene").forEach((scene) => {
    for (const cls of ["l1", "l2"]) {
      const layer = document.createElement("div");
      layer.className = `tear ${cls}`;
      scene.append(layer);
      tornLayer(layer, { inset: 3, amp: 2.6, steps: 30, topOnly: true });
    }
  });

  // 쪽 장식: 머리글, 큰 장 번호, 종이 조각, 등장 순서
  const BITS = ["#f2d29b", "#e7b7c3", "#b9cde6", "#fff6e6", "#cbb4e0"];
  pages.forEach((p, idx) => {
    p.querySelectorAll(".obj").forEach((o, i) => o.style.setProperty("--i", i));
    p.querySelectorAll(".toc-list li").forEach((li, i) => li.style.setProperty("--i", i));
    const num = p.querySelector(".eyebrow b")?.textContent;
    if (num) {
      const rh = document.createElement("span");
      rh.className = "runhead";
      rh.textContent = idx % 2 === 0 ? (p.querySelector(".eyebrow")?.textContent.replace(num, "").trim() || "") : "Light & Sound";
      p.append(rh);
      const big = document.createElement("span");
      big.className = "bignum";
      big.textContent = num;
      p.prepend(big);
    }
    const scene = p.querySelector(".scene");
    if (scene) {
      const bits = document.createElement("div");
      bits.className = "bits";
      for (let k = 0; k < 7; k++) {
        const b = document.createElement("i");
        b.style.cssText = `left:${(rnd() * 90 + 5).toFixed(1)}%;--s:${(1.4 + rnd() * 1.6).toFixed(2)}cqw;--bc:${BITS[k % BITS.length]};--dur:${(7 + rnd() * 6).toFixed(1)}s;--dl:${(-rnd() * 12).toFixed(1)}s;--dx:${(r(18)).toFixed(1)}cqw`;
        bits.append(b);
      }
      scene.append(bits);
    }
  });

  // 마우스를 따라 오브젝트가 깊이에 따라 살짝 움직임 (입체감)
  addEventListener("pointermove", (e) => {
    const x = (e.clientX / innerWidth - 0.5) * 2;
    const y = (e.clientY / innerHeight - 0.5) * 2;
    document.documentElement.style.setProperty("--px", (x * -2.2).toFixed(2));
    document.documentElement.style.setProperty("--py", (y * -1.6).toFixed(2));
  });

  // ── 장(leaf) 만들기 ───────────────────────────────
  const leaves = [];
  for (let i = 0; i < pages.length; i += 2) {
    const leaf = document.createElement("div");
    leaf.className = "leaf";
    const front = document.createElement("div");
    front.className = "face front";
    const back = document.createElement("div");
    back.className = "face back";
    front.append(pages[i]);
    if (pages[i + 1]) back.append(pages[i + 1]);
    pages[i].classList.add("is-right");
    pages[i + 1]?.classList.add("is-left");
    for (const face of [front, back]) {
      const shade = document.createElement("div");
      shade.className = "shade";
      face.append(shade);
    }
    leaf.append(front, back);
    if (i === 0) leaf.classList.add("hard");
    if (i + 2 >= pages.length) leaf.classList.add("hard");
    book.append(leaf);
    leaves.push({ el: leaf, angle: 0, front, back });
  }
  const N = leaves.length;

  // 쌓인 종이 두께
  const stackL = document.createElement("div");
  stackL.className = "stack stack-left";
  const stackR = document.createElement("div");
  stackR.className = "stack stack-right";
  book.prepend(stackL, stackR);

  // ── 상태 ─────────────────────────────────────────
  let cur = 0; // 넘어간 장 수 (0 = 닫힌 앞표지, N = 닫힌 뒤표지)
  let view = "right"; // 한 쪽 보기(세로 화면)에서 보고 있는 쪽
  let busy = false;
  let single = false;

  function layout() {
    const vw = innerWidth;
    const vh = innerHeight;
    single = vw / vh < 0.95;
    const ratio = 0.7; // 쪽 가로/세로
    const maxH = vh * (single ? 0.7 : 0.74);
    const pw = single ? Math.min(vw * 0.86, maxH * ratio) : Math.min((vw * 0.9) / 2, maxH * ratio);
    document.documentElement.style.setProperty("--pw", `${Math.round(pw)}px`);
    document.documentElement.style.setProperty("--ph", `${Math.round(pw / ratio)}px`);
    document.body.classList.toggle("single", single);
    if (!single) view = cur === N ? "left" : "right";
    render();
  }

  function shift() {
    if (single) return view === "right" ? -0.5 : 0.5;
    if (cur === 0) return -0.5;
    if (cur === N) return 0.5;
    return 0;
  }

  function setLeaf(i, angle) {
    const l = leaves[i];
    l.angle = angle;
    const t = Math.abs(angle) / 180; // 0 → 1
    const lift = Math.sin(t * Math.PI);
    // 넘어가는 동안 살짝 들리고 휘어진 느낌
    l.el.style.transform = `rotateY(${angle}deg) translateZ(${lift * 2}px)`;
    l.el.style.setProperty("--lift", lift.toFixed(3));
    l.el.style.setProperty("--t", t.toFixed(3));
    // 뒷면 숨김(backface-visibility)은 움직이는 오브젝트가 있으면 브라우저가 무시해
    // 뒤집힌 면이 비쳐 보인다. 각도로 직접 앞·뒷면을 켜고 끈다.
    const showFront = angle > -90;
    l.front.style.visibility = showFront ? "visible" : "hidden";
    l.back.style.visibility = showFront ? "hidden" : "visible";
    const moving = angle !== 0 && angle !== -180;
    l.el.classList.toggle("moving", moving);
  }

  function zOrder(active = -1) {
    leaves.forEach((l, i) => {
      const flipped = l.angle <= -90;
      l.el.style.zIndex = i === active ? 200 : flipped ? 10 + i : 100 - i;
    });
  }

  function render() {
    leaves.forEach((_, i) => setLeaf(i, i < cur ? -180 : 0));
    zOrder();
    book.style.setProperty("--shift", shift());
    book.classList.toggle("closed-front", cur === 0);
    book.classList.toggle("closed-back", cur === N);
    stackL.style.setProperty("--n", cur);
    stackR.style.setProperty("--n", N - cur);
    updateUi();
  }

  function visiblePages() {
    const left = cur > 0 ? leaves[cur - 1].back.querySelector(".page") : null;
    const right = cur < N ? leaves[cur].front.querySelector(".page") : null;
    if (single) return [view === "left" ? left : right].filter(Boolean);
    return [left, right].filter(Boolean);
  }

  function updateUi() {
    const vis = visiblePages();
    const labels = vis.map((p) => p.dataset.label);
    indicator.textContent = labels.length === 2 && /쪽$/.test(labels[0]) && /쪽$/.test(labels[1])
      ? `${labels[0].replace("쪽", "")}–${labels[1]}`
      : labels.join(" · ");
    prevBtn.disabled = cur === 0 && (!single || view === "right");
    nextBtn.disabled = cur === N;
    const steps = single ? N * 2 - 1 : N;
    const pos = single ? Math.max(0, cur * 2 - (view === "left" ? 1 : 0)) : cur;
    document.getElementById("prog")?.style.setProperty("--prog", Math.min(1, pos / steps).toFixed(3));
    // 보이지 않는 쪽의 버튼은 키보드 이동에서 제외
    pages.forEach((p) => {
      const on = vis.includes(p);
      p.classList.toggle("on", on);
      p.setAttribute("aria-hidden", on ? "false" : "true");
      p.querySelectorAll("button").forEach((b) => (b.tabIndex = on ? 0 : -1));
    });
  }

  // ── 애니메이션 ────────────────────────────────────
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

  function animateLeaf(i, from, to, duration) {
    return new Promise((resolve) => {
      if (reduceMotion) duration = 1;
      zOrder(i);
      const start = performance.now();
      const step = (now) => {
        const x = Math.min(1, (now - start) / duration);
        setLeaf(i, from + (to - from) * ease(x));
        if (x < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  }

  async function flipForward(fromAngle = 0, duration = 1100) {
    busy = true;
    const i = cur;
    cur += 1;
    if (single) view = "left";
    book.style.setProperty("--shift", shift());
    book.classList.toggle("closed-front", false);
    book.classList.toggle("closed-back", cur === N);
    updateUi();
    await animateLeaf(i, fromAngle, -180, duration * (1 - Math.abs(fromAngle) / 180 * 0.6));
    busy = false;
    render();
  }

  async function flipBackward(fromAngle = -180, duration = 1100) {
    busy = true;
    const i = cur - 1;
    cur -= 1;
    if (single) view = "right";
    book.style.setProperty("--shift", shift());
    book.classList.toggle("closed-back", false);
    book.classList.toggle("closed-front", cur === 0);
    updateUi();
    await animateLeaf(i, fromAngle, 0, duration * (1 - (180 - Math.abs(fromAngle)) / 180 * 0.6));
    busy = false;
    render();
  }

  function next() {
    if (busy || cur === N) return;
    hideHint();
    if (single && view === "left") { view = "right"; return render(); }
    flipForward();
  }
  function prev() {
    if (busy) return;
    hideHint();
    if (single && view === "right" && cur > 0) { view = "left"; return render(); }
    if (cur === 0) return;
    flipBackward();
  }

  async function goTo(pageNo) {
    // pageNo: 본문 쪽 번호(1~12). 홀수는 오른쪽, 짝수는 왼쪽 면.
    // 1장(표지 다음)부터 본문: 홀수 쪽은 장의 앞면(오른쪽), 짝수 쪽은 뒷면(왼쪽).
    const goal = Math.min(N, Math.floor(pageNo / 2) + 1); // 그 쪽이 보이려면 넘어가 있어야 할 장 수
    const wantView = pageNo % 2 === 0 ? "left" : "right";
    while (cur !== goal) {
      if (cur < goal) await flipForward(0, 480);
      else await flipBackward(-180, 480);
    }
    if (single) { view = wantView; render(); }
  }

  // ── 입력 ─────────────────────────────────────────
  nextBtn.addEventListener("click", next);
  prevBtn.addEventListener("click", prev);
  addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === "PageDown") next();
    if (e.key === "ArrowLeft" || e.key === "PageUp") prev();
    if (e.key === "Home" && !busy) { cur = 0; view = "right"; render(); }
  });
  book.addEventListener("click", (e) => {
    const go = e.target.closest("[data-goto]");
    if (go) { e.stopPropagation(); hideHint(); goTo(Number(go.dataset.goto)); }
  });

  // 끌어서 넘기기
  let drag = null;
  book.addEventListener("pointerdown", (e) => {
    if (busy || e.button !== 0 || e.target.closest("button")) return;
    const rect = book.getBoundingClientRect();
    const mid = rect.left + rect.width / 2;
    const side = e.clientX >= mid ? "right" : "left";
    drag = { x0: e.clientX, y0: e.clientY, side, mid, pw: rect.width / 2, started: false, leaf: -1, t0: performance.now() };
    book.setPointerCapture(e.pointerId);
  });
  book.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x0;
    if (!drag.started) {
      if (Math.abs(dx) < 8) return;
      drag.started = true;
      hideHint();
      // 한 쪽 보기에서 '면 바꾸기'만 필요한 경우는 손을 뗄 때 처리
      const forward = dx < 0;
      const flips = forward ? !(single && view === "left") && cur < N : !(single && view === "right") && cur > 0;
      if (flips) {
        drag.leaf = forward ? cur : cur - 1;
        drag.forward = forward;
        zOrder(drag.leaf);
      }
    }
    if (drag.leaf < 0) return;
    const span = drag.pw * 1.6;
    if (drag.forward) setLeaf(drag.leaf, Math.max(-180, Math.min(0, (dx / span) * 180)));
    else setLeaf(drag.leaf, Math.min(0, Math.max(-180, -180 + (dx / span) * 180)));
  });
  const endDrag = (e) => {
    if (!drag) return;
    const d = drag;
    drag = null;
    const dx = e.clientX - d.x0;
    const fast = Math.abs(dx) / (performance.now() - d.t0) > 0.5;
    if (!d.started) {
      // 단순 클릭: 오른쪽 면은 다음, 왼쪽 면은 이전
      if (Math.abs(e.clientY - d.y0) < 8) (d.side === "right" ? next : prev)();
      return;
    }
    if (d.leaf < 0) { (dx < 0 ? next : prev)(); return; }
    const a = leaves[d.leaf].angle;
    if (d.forward) {
      if (a < -60 || (fast && dx < 0)) flipForward(a, 900);
      else animateLeaf(d.leaf, a, 0, 400).then(render);
    } else {
      if (a > -120 || (fast && dx > 0)) flipBackward(a, 900);
      else animateLeaf(d.leaf, a, -180, 400).then(render);
    }
  };
  book.addEventListener("pointerup", endDrag);
  book.addEventListener("pointercancel", endDrag);

  // ── 처음 튜토리얼: 손가락이 표지 모서리를 살짝 끌었다 놓는 애니메이션 ──
  let tutorialOn = false;
  let tutorialCancel = false;
  const hand = document.createElement("div");
  hand.className = "tut-hand";
  hand.innerHTML = `<svg viewBox="0 0 64 64"><path d="M22 34V12a5 5 0 0 1 10 0v16l3-1a5 5 0 0 1 6 3l1-.3a5 5 0 0 1 6 3.3l.6-.1A5 5 0 0 1 54 37v9c0 9-7 16-16 16h-3c-5 0-9-2-12-6L12 43a5 5 0 0 1 7-7z" fill="#fffaf1" stroke="#4a3a2e" stroke-width="2.4" stroke-linejoin="round"/></svg><span class="ripple"></span>`;
  document.body.append(hand);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  const dot = document.createElement("div");
  dot.className = "tut-dot";
  const trail = document.createElement("div");
  trail.className = "tut-trail";
  document.body.append(trail, dot);

  async function tutorial() {
    if (reduceMotion || cur !== 0 || busy) return;
    tutorialOn = true;
    for (let round = 0; round < 2 && !tutorialCancel; round++) {
      const r0 = leaves[0].el.getBoundingClientRect();
      const sx = r0.right - r0.width * 0.06;
      const sy = r0.bottom - r0.height * 0.06;
      dot.style.left = `${sx}px`; dot.style.top = `${sy}px`;
      dot.classList.add("show");
      await wait(900);
      if (tutorialCancel) break;
      const D = 1500;
      const t0 = performance.now();
      zOrder(0);
      trail.classList.add("show");
      await new Promise((res) => {
        const step = (now) => {
          if (tutorialCancel) return res();
          const x = Math.min(1, (now - t0) / D);
          const e = Math.sin(x * Math.PI);
          const ease = e * e * (3 - 2 * e);
          setLeaf(0, -34 * ease);
          const dx = r0.width * 0.34 * ease;
          dot.style.left = `${sx - dx}px`;
          dot.style.top = `${sy - r0.height * 0.03 * ease}px`;
          trail.style.left = `${sx - dx}px`; trail.style.top = dot.style.top; trail.style.width = `${dx}px`;
          if (x < 1) requestAnimationFrame(step); else res();
        };
        requestAnimationFrame(step);
      });
      trail.classList.remove("show");
      if (!tutorialCancel) setLeaf(0, 0);
      await wait(400);
    }
    dot.classList.remove("show");
    trail.classList.remove("show");
    tutorialOn = false;
    if (!busy && cur === 0) render();
  }

  function hideHint() {
    hint.classList.add("gone");
    if (tutorialOn) {
      tutorialCancel = true;
      hand.classList.remove("show", "press"); dot.classList.remove("show"); trail.classList.remove("show");
      setLeaf(0, cur > 0 ? -180 : 0);
    }
  }
  // 입력이 오면 튜토리얼 즉시 중단
  ["pointerdown", "keydown", "wheel"].forEach((t) => addEventListener(t, () => { if (tutorialOn) hideHint(); }, { capture: true }));
  setTimeout(tutorial, 1500);

  // ── 음악: 드뷔시 「달빛」 ─────────────────────────
  const music = document.getElementById("music");
  const musicBtn = document.getElementById("musicBtn");
  const listenBtns = [...document.querySelectorAll("[data-play]")];
  let fadeTimer = null;
  function fadeTo(target, done) {
    clearInterval(fadeTimer);
    fadeTimer = setInterval(() => {
      const v = music.volume + (target > music.volume ? 0.05 : -0.05);
      music.volume = Math.min(1, Math.max(0, v));
      if (Math.abs(music.volume - target) < 0.06) { music.volume = target; clearInterval(fadeTimer); done?.(); }
    }, 60);
  }
  function setPlaying(on) {
    musicBtn.classList.toggle("playing", on);
    musicBtn.setAttribute("aria-pressed", on);
    listenBtns.forEach((b) => {
      b.classList.toggle("playing", on);
      b.textContent = on ? "❚❚ 잠시 멈추기" : "♪ 「달빛」 들어 보기";
    });
  }
  function toggleMusic() {
    if (music.paused) {
      music.volume = 0;
      music.play().then(() => { setPlaying(true); fadeTo(0.7); }).catch(() => setPlaying(false));
    } else {
      setPlaying(false);
      fadeTo(0, () => music.pause());
    }
  }
  musicBtn.addEventListener("click", toggleMusic);

  // 기본 재생: 바로 재생을 시도하고, 브라우저가 막으면 첫 터치·클릭·키 입력 때 시작
  let userStopped = false;
  musicBtn.addEventListener("click", () => { if (music.paused) userStopped = true; });
  function autoStart() {
    if (!music.paused || userStopped) return Promise.resolve(true);
    music.volume = 0;
    return music.play().then(() => { setPlaying(true); fadeTo(0.7); return true; }).catch(() => false);
  }
  music.preload = "auto";
  autoStart().then((ok) => {
    if (ok) return;
    const unlock = (e) => {
      if (e.target.closest?.("#musicBtn, [data-play]")) return cleanup();
      autoStart();
      cleanup();
    };
    const cleanup = () => ["pointerdown", "keydown", "touchstart"].forEach((t) => removeEventListener(t, unlock, true));
    ["pointerdown", "keydown", "touchstart"].forEach((t) => addEventListener(t, unlock, { capture: true }));
  });
  listenBtns.forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); toggleMusic(); }));

  addEventListener("resize", layout);
  layout();
  requestAnimationFrame(() => document.body.classList.add("ready"));
})();
