/* =========================================================
   app.js — 상태머신 & 전체 와이어링
   상태: idle → input → render → calculate → animation → done
   ========================================================= */
(function () {
  const App = (window.App = window.App || {});

  const state = {
    mode: null,      // 'perimeter' | 'side'
    step: "idle",
    shape: null,     // geometry.renderPolygon 결과
    data: null,      // { n, sideCm, perimeter }
  };

  // DOM
  const menuBtns = document.querySelectorAll(".menu-btn");
  const backBtn = document.getElementById("back-btn");
  const themeToggle = document.getElementById("theme-toggle");
  const emptyHint = document.getElementById("empty-hint");
  const statusPill = document.getElementById("status-pill");
  const canvasWrap = document.getElementById("canvas-wrap");

  /* ---------- 상태 표시 ---------- */
  function setStatus(text) {
    if (!text) { statusPill.hidden = true; return; }
    statusPill.hidden = false;
    statusPill.textContent = text;
  }
  function setActiveMenu(mode) {
    menuBtns.forEach((b) =>
      b.classList.toggle("active", b.dataset.mode === mode));
  }

  /* ---------- 흐름 ---------- */
  function start(mode) {
    reset(false);
    state.mode = mode;
    state.step = "input";
    setActiveMenu(mode);
    backBtn.disabled = false;
    emptyHint.hidden = true;
    App.modals.openInput(mode, onInputSubmit, onModalClose);
  }

  // 모달 X(끝내기) → 초기 상태로
  function onModalClose() { reset(true); }

  function onInputSubmit(input) {
    // 입력값으로 데이터 확정
    if (state.mode === "perimeter") {
      state.data = {
        n: input.n,
        sideCm: input.sideCm,
        perimeter: input.n * input.sideCm,
      };
    } else {
      state.data = {
        n: input.n,
        perimeter: input.perimeter,
        sideCm: input.perimeter / input.n,
      };
    }

    App.modals.close();
    state.step = "render";
    state.shape = App.geometry.renderPolygon(state.data.n, state.data.sideCm);
    setStatus(`정${state.data.n}각형 · 한 변 ${fmt(state.data.sideCm)}cm`);

    // 도형이 만들어지는 애니메이션 → 안내 메시지 → 계산 모달
    App.animation.buildIntro(state.mode, state.data, state.shape, openCalcStep);
  }

  function openCalcStep() {
    state.step = "calculate";
    App.modals.openCalc(state.mode, state.data, onCalcSuccess, onCalcWrong, onModalClose);
  }

  function onCalcWrong() {
    // 배경 도형 흔들림 0.5초
    canvasWrap.classList.remove("shake");
    void canvasWrap.offsetWidth; // 리플로우로 애니메이션 재시작
    canvasWrap.classList.add("shake");
    setTimeout(() => canvasWrap.classList.remove("shake"), 600);
  }

  function onCalcSuccess() {
    App.modals.close();
    state.step = "animation";
    App.animation.play(state.mode, state.data, state.shape).then(() => {
      state.step = "done";
    });
  }

  /* ---------- 리셋 / 되돌아가기 ---------- */
  function reset(toIdle = true) {
    App.animation.stop();
    App.modals.close();
    App.geometry.clearLayer("shape-layer");
    App.geometry.clearLayer("anim-layer");
    App.geometry.clearLayer("ruler-layer");
    const sl = document.getElementById("shape-layer");
    sl.style.opacity = "1";
    sl.removeAttribute("transform");
    document.querySelectorAll(".canvas-banner").forEach((b) => b.remove());
    state.shape = null;
    state.data = null;
    setStatus("");
    if (toIdle) {
      state.mode = null;
      state.step = "idle";
      setActiveMenu(null);
      backBtn.disabled = true;
      emptyHint.hidden = false;
    }
  }

  /* ---------- 다크 모드 ---------- */
  function initTheme() {
    const saved = localStorage.getItem("dulle-theme");
    if (saved === "dark") document.body.classList.add("dark-mode");
  }
  function toggleTheme() {
    const dark = document.body.classList.toggle("dark-mode");
    localStorage.setItem("dulle-theme", dark ? "dark" : "light");
    // 도형이 떠 있으면 격자/색 갱신 위해 다시 그림
    if (state.shape && state.data && state.step !== "animation") {
      state.shape = App.geometry.renderPolygon(state.data.n, state.data.sideCm);
    }
  }

  /* ---------- 유틸 ---------- */
  function fmt(x) {
    return Number.isInteger(x) ? String(x) : String(Math.round(x * 100) / 100);
  }

  /* ---------- 이벤트 ---------- */
  menuBtns.forEach((b) =>
    b.addEventListener("click", () => start(b.dataset.mode)));
  backBtn.addEventListener("click", () => reset(true));
  themeToggle.addEventListener("click", toggleTheme);

  // 창 크기 변경 시 도형/격자 재계산(애니메이션 중이 아닐 때)
  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (state.shape && state.data &&
          (state.step === "render" || state.step === "done" || state.step === "calculate")) {
        state.shape = App.geometry.renderPolygon(state.data.n, state.data.sideCm);
      }
    }, 200);
  });

  initTheme();
})();
