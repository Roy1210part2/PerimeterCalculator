/* =========================================================
   geometry.js — 정다각형 좌표 계산 · cm↔px 스케일링 ·
   자동 줌 · 무한 격자 렌더 · 변(edge) SVG 생성
   전역 네임스페이스: window.App.geometry
   ========================================================= */
(function () {
  const App = (window.App = window.App || {});
  const SVG_NS = "http://www.w3.org/2000/svg";

  const MIN_SIDES = 3;
  const MAX_SIDES = 15; // PRD: 최대 정15각형 제한
  const CANVAS_PADDING = 80; // 도형이 화면 가장자리에서 떨어질 여백(px)

  /**
   * 정n각형 꼭짓점 좌표(단위: cm)를 중심(0,0) 기준으로 계산.
   * 외접반지름 R = s / (2·sin(π/n)).
   * 첫 꼭짓점을 위쪽(-90°)에 두어 보기 좋게 배치.
   */
  function polygonVerticesCm(n, sideCm) {
    const R = sideCm / (2 * Math.sin(Math.PI / n));
    const verts = [];
    for (let k = 0; k < n; k++) {
      const theta = -Math.PI / 2 + (k * 2 * Math.PI) / n;
      verts.push({ x: R * Math.cos(theta), y: R * Math.sin(theta) });
    }
    return verts;
  }

  /**
   * 자동 줌: 도형 bounding box가 캔버스 안에 패딩을 두고 들어가도록
   * cm→px 배율을 계산. 작은 도형은 과도하게 커지지 않도록 상한(60px/cm).
   */
  function computeScale(vertsCm, viewW, viewH) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const v of vertsCm) {
      minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x);
      minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y);
    }
    const wCm = maxX - minX || 1;
    const hCm = maxY - minY || 1;
    const availW = viewW - CANVAS_PADDING * 2;
    const availH = viewH - CANVAS_PADDING * 2;
    const fit = Math.min(availW / wCm, availH / hCm);
    return Math.max(8, Math.min(60, fit)); // px per cm
  }

  /** cm 좌표 → 화면(px) 좌표. 도형을 캔버스 중앙에 배치. */
  function toScreen(vertsCm, cmToPx, viewW, viewH) {
    let cx = 0, cy = 0;
    for (const v of vertsCm) { cx += v.x; cy += v.y; }
    cx /= vertsCm.length; cy /= vertsCm.length;
    return vertsCm.map((v) => ({
      x: viewW / 2 + (v.x - cx) * cmToPx,
      y: viewH / 2 + (v.y - cy) * cmToPx,
    }));
  }

  /** 격자 pattern 칸 크기를 현재 cmToPx에 맞춰 갱신(1cm = 1칸). */
  function updateGrid(cmToPx) {
    const pattern = document.getElementById("grid-pattern");
    const path = pattern.querySelector("path");
    const size = cmToPx;
    pattern.setAttribute("width", size);
    pattern.setAttribute("height", size);
    path.setAttribute("d", `M ${size} 0 L 0 0 0 ${size}`);
  }

  /** 뷰박스(현재 캔버스 픽셀 크기) 측정. */
  function measureView() {
    const wrap = document.getElementById("canvas-wrap");
    const rect = wrap.getBoundingClientRect();
    const w = Math.max(320, rect.width);
    const h = Math.max(320, rect.height);
    const stage = document.getElementById("stage");
    stage.setAttribute("viewBox", `0 0 ${w} ${h}`);
    return { w, h };
  }

  function clearLayer(id) {
    const g = document.getElementById(id);
    while (g.firstChild) g.removeChild(g.firstChild);
  }

  /**
   * 도형을 #shape-layer에 그린다.
   * 반환: { points, edges, cmToPx, sideCm, n } — 애니메이션에서 재사용.
   * edges[k] = { line(SVG), a:{x,y}, b:{x,y} }  (a→b 방향)
   */
  function renderPolygon(n, sideCm) {
    n = Math.max(MIN_SIDES, Math.min(MAX_SIDES, n));
    const { w, h } = measureView();
    const vertsCm = polygonVerticesCm(n, sideCm);
    const cmToPx = computeScale(vertsCm, w, h);
    updateGrid(cmToPx);

    const points = toScreen(vertsCm, cmToPx, w, h);

    clearLayer("shape-layer");
    clearLayer("anim-layer");
    clearLayer("ruler-layer");
    const layer = document.getElementById("shape-layer");

    // 채움(옅은 블루)
    const poly = document.createElementNS(SVG_NS, "polygon");
    poly.setAttribute("points", points.map((p) => `${p.x},${p.y}`).join(" "));
    poly.setAttribute("class", "shape-fill");
    layer.appendChild(poly);

    // 각 변을 개별 line으로 (스포트라이트/펼치기 재사용)
    const edges = [];
    for (let k = 0; k < n; k++) {
      const a = points[k];
      const b = points[(k + 1) % n];
      const line = document.createElementNS(SVG_NS, "line");
      line.setAttribute("x1", a.x); line.setAttribute("y1", a.y);
      line.setAttribute("x2", b.x); line.setAttribute("y2", b.y);
      line.setAttribute("class", "shape-edge");
      line.dataset.edge = k;
      layer.appendChild(line);
      edges.push({ line, a, b });
    }

    // 꼭짓점 점
    for (const p of points) {
      const c = document.createElementNS(SVG_NS, "circle");
      c.setAttribute("cx", p.x); c.setAttribute("cy", p.y);
      c.setAttribute("r", 4);
      c.setAttribute("class", "shape-vertex");
      layer.appendChild(c);
    }

    return { points, edges, cmToPx, sideCm, n, view: { w, h } };
  }

  App.geometry = {
    MIN_SIDES,
    MAX_SIDES,
    polygonVerticesCm,
    renderPolygon,
    measureView,
    clearLayer,
    SVG_NS,
  };
})();
