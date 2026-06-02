/* =========================================================
   modals.js — 2단계 모달 시스템
   1) 입력 모달: 변의 수 / 한 변 또는 둘레 입력
   2) 계산 모달: 동적 빈칸 수식 채우기 + 검증
   전역 네임스페이스: window.App.modals
   ========================================================= */
(function () {
  const App = (window.App = window.App || {});

  const overlay = () => document.getElementById("overlay");
  const body = () => document.getElementById("modal-body");

  function open() { overlay().hidden = false; }
  function close() { overlay().hidden = true; body().innerHTML = ""; }

  /* ---------- 공통 빌더 ---------- */
  function el(tag, cls, html) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  /** 빈칸 input 생성. expected: 정답 숫자. group: 교환법칙 그룹명(선택). */
  function blank(expected, group) {
    const i = el("input", "blank");
    i.type = "number";
    i.inputMode = "numeric";
    i.dataset.answer = String(expected);
    if (group) i.dataset.group = group;
    return i;
  }

  /** 고정 항(숫자/단어) span */
  function term(text) { return el("span", "term", text); }
  function op(text) { return el("span", "op", text); }

  function fmt(x) {
    return Number.isInteger(x) ? String(x) : String(Math.round(x * 100) / 100);
  }

  /** 모달 우상단 X(끝내기) 버튼 추가 */
  function addClose(onClose) {
    const x = el("button", "modal-close", "×");
    x.setAttribute("aria-label", "끝내기");
    x.title = "끝내기";
    x.addEventListener("click", () => onClose && onClose());
    body().appendChild(x);
  }

  /* =======================================================
     입력 모달
     mode === 'perimeter' → { n, sideCm }
     mode === 'side'      → { n, perimeter }
     ======================================================= */
  function openInput(mode, onSubmit, onClose) {
    const isPeri = mode === "perimeter";
    body().innerHTML = "";
    addClose(onClose);

    const title = el("h2", "modal-title",
      isPeri ? "정다각형의 둘레 구하기" : "정다각형의 한 변 구하기");
    const hint = el("p", "modal-hint",
      "정다각형은 모든 변의 길이가 같아요. 값을 입력하면 격자판 위에 도형이 그려집니다.");

    // 변의 수
    const f1 = el("div", "field");
    f1.innerHTML = `<label for="in-n">변의 수</label>`;
    const inN = el("input"); inN.id = "in-n"; inN.type = "number";
    inN.min = String(App.geometry.MIN_SIDES);
    inN.max = String(App.geometry.MAX_SIDES);
    inN.placeholder = `${App.geometry.MIN_SIDES} ~ ${App.geometry.MAX_SIDES}`;
    f1.appendChild(inN);
    f1.appendChild(el("p", "field-note",
      `${App.geometry.MIN_SIDES}각형부터 ${App.geometry.MAX_SIDES}각형까지 만들 수 있어요`));

    // 두 번째 값
    const f2 = el("div", "field");
    f2.innerHTML = `<label for="in-v">${isPeri ? "한 변의 길이 (cm)" : "둘레 (cm)"}</label>`;
    const inV = el("input"); inV.id = "in-v"; inV.type = "number"; inV.min = "1";
    inV.placeholder = isPeri ? "예: 4" : "예: 24";
    f2.appendChild(inV);

    const feedback = el("p", "modal-feedback");

    const actions = el("div", "modal-actions");
    const submit = el("button", "btn btn-primary", "도형 그리기");
    actions.appendChild(submit);

    [title, hint, f1, f2, feedback, actions].forEach((n) => body().appendChild(n));
    open();
    setTimeout(() => inN.focus(), 50);

    function trySubmit() {
      const n = parseInt(inN.value, 10);
      const v = parseFloat(inV.value);
      if (!Number.isInteger(n) || n < App.geometry.MIN_SIDES || n > App.geometry.MAX_SIDES) {
        feedback.textContent = `변의 수는 ${App.geometry.MIN_SIDES}~${App.geometry.MAX_SIDES} 사이여야 해요`;
        feedback.className = "modal-feedback error";
        return;
      }
      if (!(v > 0)) {
        feedback.textContent = "0보다 큰 값을 입력해 주세요";
        feedback.className = "modal-feedback error";
        return;
      }
      if (!isPeri && v % n !== 0) {
        feedback.textContent = "둘레가 변의 수로 나누어떨어지도록 입력해 주세요 (한 변이 정수)";
        feedback.className = "modal-feedback error";
        return;
      }
      if (isPeri) onSubmit({ n, sideCm: v });
      else onSubmit({ n, perimeter: v });
    }

    submit.addEventListener("click", trySubmit);
    [inN, inV].forEach((inp) =>
      inp.addEventListener("keydown", (e) => { if (e.key === "Enter") trySubmit(); }));
  }

  /* =======================================================
     계산 모달
     data(perimeter) = { n, sideCm, perimeter }
     data(side)      = { n, perimeter, sideCm }
     ======================================================= */
  function openCalc(mode, data, onSuccess, onWrong, onClose) {
    const isPeri = mode === "perimeter";
    body().innerHTML = "";
    addClose(onClose);

    const { n, sideCm, perimeter } = data;

    const title = el("h2", "modal-title", "수식을 완성해 보세요");
    const hint = el("p", "modal-hint",
      isPeri
        ? "모든 변의 길이가 같으니, 더하기를 곱하기로 바꿀 수 있어요."
        : "한 변이 여러 개 모여 둘레가 돼요. 거꾸로 나누면 한 변을 구할 수 있어요.");
    // 주어진 조건 표시(풀이를 돕기 위해). 한 변 구하기에서는 정답인 한 변은 숨김.
    const context = el("div", "modal-context",
      isPeri
        ? `한 변의 길이 <b>${fmt(sideCm)}cm</b> · 변의 수 <b>${n}개</b>`
        : `둘레 <b>${fmt(perimeter)}cm</b> · 변의 수 <b>${n}개</b>`);
    body().appendChild(title);
    body().appendChild(hint);
    body().appendChild(context);

    if (isPeri) {
      // Step 1: s + s + ... (n개) = 합
      const s1 = stepBox("더하기로 구하기");
      const row1 = el("div", "formula");
      for (let k = 0; k < n; k++) {
        row1.appendChild(blank(sideCm));
        if (k < n - 1) row1.appendChild(op("+"));
      }
      row1.appendChild(op("="));
      row1.appendChild(blank(perimeter));
      s1.appendChild(row1);

      // Step 2: s × n = P (곱셈 교환법칙 인정 — 4×7, 7×4 모두 정답)
      const s2 = stepBox("곱하기로 간단히");
      const row2 = el("div", "formula");
      row2.appendChild(blank(sideCm, "mult"));
      row2.appendChild(op("×"));
      row2.appendChild(blank(n, "mult"));
      row2.appendChild(op("="));
      row2.appendChild(blank(perimeter));
      s2.appendChild(row2);

      body().appendChild(s1);
      body().appendChild(s2);
    } else {
      // Step 1: 한 변 + 한 변 + ... = [둘레]
      const s1 = stepBox("한 변이 모여 둘레가 돼요");
      const row1 = el("div", "formula");
      for (let k = 0; k < n; k++) {
        row1.appendChild(term("한 변"));
        if (k < n - 1) row1.appendChild(op("+"));
      }
      row1.appendChild(op("="));
      row1.appendChild(blank(perimeter));
      s1.appendChild(row1);

      // Step 2: 한 변 × [변의 수] = [둘레]
      const s2 = stepBox("곱하기로 나타내면");
      const row2 = el("div", "formula");
      row2.appendChild(term("한 변"));
      row2.appendChild(op("×"));
      row2.appendChild(blank(n));
      row2.appendChild(op("="));
      row2.appendChild(blank(perimeter));
      s2.appendChild(row2);

      // Step 3: [둘레] ÷ [변의 수] = [한 변]
      const s3 = stepBox("거꾸로 나누면 한 변!");
      const row3 = el("div", "formula");
      row3.appendChild(blank(perimeter));
      row3.appendChild(op("÷"));
      row3.appendChild(blank(n));
      row3.appendChild(op("="));
      row3.appendChild(blank(sideCm));
      s3.appendChild(row3);

      body().appendChild(s1);
      body().appendChild(s2);
      body().appendChild(s3);
    }

    const feedback = el("p", "modal-feedback");
    const actions = el("div", "modal-actions");
    const check = el("button", "btn btn-primary", "정답 확인");
    actions.appendChild(check);
    body().appendChild(feedback);
    body().appendChild(actions);
    open();

    function stepBox(label) {
      const box = el("div", "formula-step");
      box.appendChild(el("div", "step-label", label));
      return box;
    }

    function validate() {
      const blanks = [...body().querySelectorAll(".blank")];
      let allOk = true;

      // 교환법칙 그룹: 입력값의 집합이 정답값의 집합과 같으면 모두 정답
      const groups = {};
      for (const b of blanks) {
        if (b.dataset.group) (groups[b.dataset.group] ||= []).push(b);
      }
      const grouped = new Set();
      for (const key in groups) {
        const gb = groups[key];
        gb.forEach((b) => grouped.add(b));
        const expected = gb.map((b) => parseFloat(b.dataset.answer)).sort((a, c) => a - c);
        const got = gb.map((b) => parseFloat(b.value)).sort((a, c) => a - c);
        const ok = got.every((v) => !Number.isNaN(v)) &&
          expected.every((v, i) => v === got[i]);
        gb.forEach((b) => { b.classList.toggle("ok", ok); b.classList.toggle("bad", !ok); });
        if (!ok) allOk = false;
      }

      for (const b of blanks) {
        if (grouped.has(b)) continue;
        const expected = parseFloat(b.dataset.answer);
        const got = parseFloat(b.value);
        const ok = got === expected;
        b.classList.toggle("ok", ok);
        b.classList.toggle("bad", !ok);
        if (!ok) allOk = false;
      }
      if (allOk) {
        feedback.textContent = "정답이에요! 도형으로 확인해 볼까요?";
        feedback.className = "modal-feedback success";
        check.disabled = true;
        setTimeout(() => onSuccess(), 600);
      } else {
        feedback.textContent = "다시 한 번 살펴봐요. 정다각형은 모든 변이 같아요!";
        feedback.className = "modal-feedback error";
        onWrong(); // 배경 도형 흔들림
      }
    }

    check.addEventListener("click", validate);
  }

  App.modals = { openInput, openCalc, close };
})();
