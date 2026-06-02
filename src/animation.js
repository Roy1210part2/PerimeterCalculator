/* =========================================================
   animation.js — 정답 후 시각 피드백
   타이밍(PRD): 1.0s 대기 → 1.5s 스포트라이트 → 1.5s 수식 팝업
                → 2.5s 격자=자 펼치기(드래그 인터랙션)
   전역 네임스페이스: window.App.animation
   ========================================================= */
(function () {
  const App = (window.App = window.App || {});
  const SVG_NS = App.geometry.SVG_NS;

  let cancelled = false;

  function svgEl(tag, attrs, cls) {
    const n = document.createElementNS(SVG_NS, tag);
    if (attrs) for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (cls) n.setAttribute("class", cls);
    return n;
  }

  function wait(ms) {
    return new Promise((res) => setTimeout(() => res(), ms));
  }

  /** t: 0→1 보간 트윈 */
  function tween(duration, onUpdate) {
    return new Promise((resolve) => {
      const start = performance.now();
      function frame(now) {
        if (cancelled) return resolve();
        const t = Math.min(1, (now - start) / duration);
        onUpdate(t);
        if (t < 1) requestAnimationFrame(frame);
        else resolve();
      }
      requestAnimationFrame(frame);
    });
  }

  const lerp = (a, b, t) => a + (b - a) * t;
  function lerpAngle(a, b, t) {
    let d = b - a;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return a + d * t;
  }

  /* ---------- 0) 도형 등장 + 안내 배너 ---------- */
  async function buildIntro(mode, data, shape, onProceed) {
    cancelled = false;
    const layer = document.getElementById("shape-layer");
    const { w, h } = shape.view;
    const cx = w / 2, cy = h / 2;
    layer.removeAttribute("transform");

    // 중심 기준 살짝 튀어오르며 등장
    await tween(700, (p) => {
      const e = easeOutBack(p);
      const s = 0.4 + 0.6 * e;
      layer.style.opacity = String(Math.min(1, p * 1.6));
      layer.setAttribute("transform",
        `translate(${cx} ${cy}) scale(${s}) translate(${-cx} ${-cy})`);
    });
    layer.removeAttribute("transform");
    layer.style.opacity = "1";
    if (cancelled) return;

    showBanner(mode, onProceed);
  }

  function showBanner(mode, onProceed) {
    const wrap = document.getElementById("canvas-wrap");
    wrap.querySelectorAll(".canvas-banner").forEach((b) => b.remove());

    const banner = document.createElement("div");
    banner.className = "canvas-banner";
    const msg = mode === "perimeter"
      ? "도형이 완성됐어요! 둘레를 구해볼까요?"
      : "도형이 완성됐어요! 한 변을 구해볼까요?";
    banner.appendChild(Object.assign(document.createElement("span"),
      { className: "banner-msg", textContent: msg }));

    const btn = document.createElement("button");
    btn.className = "btn btn-primary banner-btn";
    btn.textContent = mode === "perimeter" ? "둘레 구하기" : "한 변 구하기";
    btn.addEventListener("click", () => { banner.remove(); onProceed && onProceed(); });
    banner.appendChild(btn);
    wrap.appendChild(banner);
  }

  function easeOutBack(t) {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  /* ---------- 1) 변 스포트라이트 (변의 길이·변의 수 크게 표시) ---------- */
  async function spotlight(shape, data, mode) {
    const { edges } = shape;
    const labels = sideLabels(shape, data);
    const per = 1500 / edges.length;
    for (let k = 0; k < edges.length; k++) {
      if (cancelled) return;
      edges[k].line.classList.add("edge-spotlight");
      await wait(per);
    }
    await wait(150);
    labels.forEach((l) => l.remove());
  }

  /** 스포트라이트 중 화면 좌측에 큰 글씨로 조건 표시 */
  function sideLabels(shape, data) {
    const layer = document.getElementById("anim-layer");
    const lines = [`한 변 ${fmt(data.sideCm)} cm`, `변의 수 ${data.n} 개`];
    return lines.map((txt, i) => {
      const t = svgEl("text",
        { x: 48, y: 86 + i * 56, "text-anchor": "start" }, "anim-side-label");
      t.textContent = txt;
      t.style.opacity = "0";
      layer.appendChild(t);
      tween(350, (p) => { t.style.opacity = String(p); });
      return t;
    });
  }

  /* ---------- 2) 중앙 수식 팝업 ---------- */
  async function formulaPopup(mode, data, shape) {
    const layer = document.getElementById("anim-layer");
    const { w, h } = shape.view;
    const text =
      mode === "perimeter"
        ? `${fmt(data.sideCm)} × ${data.n} = ${fmt(data.perimeter)}`
        : `${fmt(data.perimeter)} ÷ ${data.n} = ${fmt(data.sideCm)}`;

    const t = svgEl("text", {
      x: w / 2, y: h / 2,
      "text-anchor": "middle", "dominant-baseline": "middle",
    }, "anim-formula-text");
    t.textContent = text;
    t.style.opacity = "0";
    layer.appendChild(t);

    await tween(300, (p) => {
      t.style.opacity = String(p);
      t.setAttribute("transform", `translate(${w / 2} ${h / 2}) scale(${lerp(0.8, 1, p)}) translate(${-w / 2} ${-h / 2})`);
    });
    await wait(1200);
    await tween(300, (p) => { t.style.opacity = String(1 - p); });
    t.remove();
  }

  /* ---------- 3) 격자 = 자(ruler) 펼치기 (차별점) ---------- */
  async function rulerUnroll(mode, data, shape) {
    const { edges, cmToPx, sideCm, n, perimeter, view } = {
      ...shape, perimeter: data.perimeter,
    };
    const { w, h } = view;
    const margin = 70;
    const availW = w - margin * 2;

    const totalLenBase = perimeter * cmToPx;
    const rulerScale = Math.min(1, availW / totalLenBase);
    const pxPerCm = cmToPx * rulerScale;
    const segLen = sideCm * pxPerCm;
    const totalLen = perimeter * pxPerCm;

    const baselineY = h - 95;
    const x0 = (w - totalLen) / 2;

    // 원본 도형은 흐리게
    document.getElementById("shape-layer").style.opacity = "0.18";
    edges.forEach((e) => e.line.classList.remove("edge-spotlight"));

    const layer = document.getElementById("ruler-layer");
    App.geometry.clearLayer("ruler-layer");

    // 펼쳐질 변 복사본(색 구분 → 같은 길이 n개 가시화)
    const segs = edges.map((e, k) => {
      const origAngle = Math.atan2(e.b.y - e.a.y, e.b.x - e.a.x);
      const line = svgEl("line", { "stroke-width": 7, "stroke-linecap": "round" });
      line.setAttribute("stroke", `hsl(${(k * 360) / n}, 75%, 55%)`);
      layer.appendChild(line);
      return {
        line, origStart: e.a, origAngle,
        targetStart: { x: x0 + k * segLen, y: baselineY },
        len: Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y),
      };
    });

    // 자 눈금(cm) + 번호 — 펼침 진행도에 따라 드러남
    const tickG = svgEl("g");
    layer.appendChild(tickG);
    const ticks = [];
    for (let c = 0; c <= perimeter; c++) {
      const x = x0 + c * pxPerCm;
      const tick = svgEl("line", {
        x1: x, y1: baselineY + 10, x2: x, y2: baselineY + 22,
      }, "ruler-tick");
      tickG.appendChild(tick);
      let label = null;
      if (perimeter <= 24 || c % 2 === 0 || c === perimeter) {
        label = svgEl("text", {
          x, y: baselineY + 40, "text-anchor": "middle",
        }, "ruler-label");
        label.textContent = c;
        tickG.appendChild(label);
      }
      ticks.push({ x, tick, label, cm: c });
    }

    // 총합 라벨
    const total = svgEl("text", {
      x: w / 2, y: baselineY - 28, "text-anchor": "middle",
    }, "ruler-total");
    total.textContent =
      mode === "perimeter"
        ? `둘레 = ${fmt(perimeter)} cm`
        : `둘레 ${fmt(perimeter)} cm 를 ${n}등분 → 한 변 ${fmt(sideCm)} cm`;
    total.style.opacity = "0";
    layer.appendChild(total);

    const hintText = svgEl("text", {
      x: w / 2, y: h - 24, "text-anchor": "middle",
    }, "unroll-hint-text");
    hintText.textContent = "손가락으로 끌어 다시 펼치거나 감아 보세요";
    hintText.style.opacity = "0";
    layer.appendChild(hintText);

    // 드래그 핸들
    const handle = svgEl("circle", { r: 13 }, "unroll-handle");
    handle.style.opacity = "0";
    layer.appendChild(handle);

    // 진행도 t에 따라 모든 변을 보간하여 다시 그림
    function setT(t) {
      let endPt = { x: x0, y: baselineY };
      segs.forEach((s) => {
        const start = {
          x: lerp(s.origStart.x, s.targetStart.x, t),
          y: lerp(s.origStart.y, s.targetStart.y, t),
        };
        const angle = lerpAngle(s.origAngle, 0, t);
        const len = lerp(s.len, segLen, t);
        const ex = start.x + Math.cos(angle) * len;
        const ey = start.y + Math.sin(angle) * len;
        s.line.setAttribute("x1", start.x);
        s.line.setAttribute("y1", start.y);
        s.line.setAttribute("x2", ex);
        s.line.setAttribute("y2", ey);
        endPt = { x: ex, y: ey };
      });
      // 눈금: 펼친 만큼만 드러냄
      const shownCm = t * perimeter;
      ticks.forEach((tk) => {
        const vis = tk.cm <= shownCm + 0.001 ? 1 : 0.12;
        tk.tick.style.opacity = String(vis);
        if (tk.label) tk.label.style.opacity = String(vis);
      });
      const done = t > 0.985 ? 1 : 0;
      total.style.opacity = String(t * t);
      handle.style.opacity = String(Math.max(0.0, t));
      hintText.style.opacity = String(done);
      handle.setAttribute("cx", endPt.x);
      handle.setAttribute("cy", endPt.y);
    }

    setT(0);
    await tween(2500, (p) => setT(easeInOut(p)));
    setT(1);

    // 인터랙티브 스크럽: 핸들을 좌우로 끌어 t 조절
    enableScrub(handle, x0, totalLen, setT);
  }

  function enableScrub(handle, x0, totalLen, setT) {
    let dragging = false;
    const stage = document.getElementById("stage");

    function clientToSvgX(clientX) {
      const pt = stage.createSVGPoint();
      pt.x = clientX; pt.y = 0;
      const m = stage.getScreenCTM().inverse();
      return pt.matrixTransform(m).x;
    }
    function onMove(e) {
      if (!dragging) return;
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const sx = clientToSvgX(clientX);
      const t = Math.max(0, Math.min(1, (sx - x0) / totalLen));
      setT(t);
      e.preventDefault();
    }
    function onUp() { dragging = false; }
    function onDown(e) { dragging = true; onMove(e); }

    handle.addEventListener("mousedown", onDown);
    handle.addEventListener("touchstart", onDown, { passive: false });
    window.addEventListener("mousemove", onMove);
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("mouseup", onUp);
    window.addEventListener("touchend", onUp);
  }

  function easeInOut(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  function fmt(x) {
    return Number.isInteger(x) ? String(x) : String(Math.round(x * 100) / 100);
  }

  /* ---------- 전체 시퀀스 ---------- */
  async function play(mode, data, shape) {
    cancelled = false;
    await wait(1000); // 1.0초 대기
    if (cancelled) return;
    await spotlight(shape, data, mode); // 1.5초
    if (cancelled) return;
    await formulaPopup(mode, data, shape); // 1.5초
    if (cancelled) return;
    await rulerUnroll(mode, data, shape); // 2.5초 + 인터랙션
  }

  function stop() { cancelled = true; }

  App.animation = { buildIntro, play, stop };
})();
