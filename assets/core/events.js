function mapTvControl(el, clientX) {
  if (!el.closest('[data-name="menu-inner"], [role="menu"]')) {
    if (el.closest('[data-name="arrow"], [data-role="arrow"], [class*="arrow" i], [class*="Arrow"]')) return null;
  }
  if (el.closest('[data-name="menu-inner"], [role="menu"]') && el.closest('[class*="favorite" i], [class*="star" i]')) {
    if (typeof syncTvFavorites === "function") {
      setTimeout(() => {
        if (syncTvFavorites() && typeof refreshFavBar === "function") refreshFavBar();
      }, 180);
    }
    return null;
  }

  const btn = el.closest('button, [role="button"], [role="menuitem"], [data-name^="LineTool"]') || el.closest('[data-name]');
  if (!btn) return null;

  const leftToolbar = btn.closest('[data-name="left-toolbar"], .layout__area--left, [class*="drawingToolbar"]');
  const inLeftToolbar = leftToolbar !== null;
  const inPopupOrFav = btn.closest('[class*="floating-toolbar" i], [class*="favorite" i], [data-name="favorite-drawings-toolbar"], [data-name="menu-inner"], [role="menu"], [class*="menuWrap"]') !== null;
  if (!inLeftToolbar && !inPopupOrFav) return null;

  if (inLeftToolbar && typeof clientX === "number") {
    const r = btn.getBoundingClientRect();
    if (r.width <= 18 || (r.width > 20 && clientX >= r.right - 12)) return null;
    const ltRect = leftToolbar.getBoundingClientRect();
    if (clientX >= ltRect.right - 10) return null;
  }

  const namedEl = el.closest('[data-name]') || btn.querySelector('[data-name]');
  const labeledEl = el.closest('[aria-label], [data-tooltip], [title]') || btn.querySelector('[aria-label], [data-tooltip], [title]');
  const candidates = [
    btn.getAttribute("aria-label"),
    btn.getAttribute("data-tooltip"),
    btn.getAttribute("title"),
    labeledEl && labeledEl.getAttribute("aria-label"),
    labeledEl && labeledEl.getAttribute("data-tooltip"),
    labeledEl && labeledEl.getAttribute("title"),
    namedEl && namedEl !== btn && namedEl.getAttribute("data-name"),
    btn.getAttribute("data-name"),
  ].filter(Boolean);
  if (btn.textContent) candidates.push(btn.textContent);

  const attrs = candidates
    .join(" ")
    .toLowerCase()
    .replace(/[_-]+/g, " ");

  if (attrs.includes("stay-in-drawing") || attrs.includes("stay in drawing")) return { action: "stay" };
  if (attrs.includes("strong-magnet") || attrs.includes("strong magnet")) return { action: "magnetStrong" };
  if (attrs.includes("weak-magnet") || attrs.includes("weak magnet")) return { action: "magnetWeak" };
  if (attrs.includes("magnet")) return { action: "magnet" };
  if (attrs.includes("lock-all") || attrs.includes("lock all drawing") || attrs.includes("lock drawings")) return { action: "lockAll" };
  if (attrs.includes("hide-all") || attrs.includes("hide all drawing")) return { action: "hideAll" };
  if (attrs.includes("remove-all") || attrs.includes("remove drawings") || attrs.includes("remove all drawing")) return { action: "clearAll" };

  if (attrs.includes("cursor") || attrs.includes("crosshair") || attrs.includes("dot")) return { tool: "cursor", passThrough: true };
  if (attrs.includes("eraser")) return { tool: "eraser" };

  for (const c of candidates) {
    const toolId = mapTvToolId(c);
    if (toolId) return { tool: toolId };
  }

  return null;
}

function handleTvToolbarEvent(e) {
  if (state.nativeTvMode || isUiTarget(e.target)) return;
  const mapped = mapTvControl(e.target, e.clientX);
  if (!mapped) return;

  if (mapped.tool && mapped.passThrough) {
    if (e.type === "click") selectTool(mapped.tool);
    return;
  }

  e.stopImmediatePropagation();
  e.preventDefault();

  const inMenu = e.target.closest('[data-name="menu-inner"], [role="menu"]') !== null;

  if (e.type !== "click" && (inMenu || e.type !== "pointerdown")) return;
  if (inMenu && e.type !== "click") return;

  if (mapped.action === "stay") {
    if (e.type === "pointerdown") {
      state.config.stayInDrawingMode = !state.config.stayInDrawingMode;
      saveConfig();
      refreshStatus();
      nllLog(`Stay in drawing mode: ${state.config.stayInDrawingMode ? "on" : "off"}`);
    }
    return;
  }
  if (mapped.action === "magnetWeak") {
    if (e.type === "click" || e.type === "pointerdown") {
      state.magnet = true;
      state.magnetMode = "weak";
      refreshStatus();
      nllLog("Magnet: weak");
    }
    return;
  }
  if (mapped.action === "magnetStrong") {
    if (e.type === "click" || e.type === "pointerdown") {
      state.magnet = true;
      state.magnetMode = "strong";
      refreshStatus();
      nllLog("Magnet: strong");
    }
    return;
  }
  if (mapped.action === "magnet") {
    if (e.type === "pointerdown") {
      state.magnet = !state.magnet;
      if (!state.magnetMode) state.magnetMode = "weak";
      refreshStatus();
      nllLog(`Magnet: ${state.magnet ? state.magnetMode : "off"}`);
    }
    return;
  }
  if (mapped.action === "lockAll") {
    if (e.type === "pointerdown") {
      state.config.lockAll = !state.config.lockAll;
      saveConfig();
      refreshStatus();
      nllLog(`Lock all: ${state.config.lockAll ? "on" : "off"}`);
    }
    return;
  }
  if (mapped.action === "hideAll") {
    if (e.type === "pointerdown") {
      state.drawingsHidden = !state.drawingsHidden;
      refreshStatus();
    }
    return;
  }
  if (mapped.action === "clearAll") {
    if (e.type === "click") {
      if (confirm(`Remove all overlay drawings on ${state.ticker}?`)) {
        state.db[state.ticker] = [];
        state.selectedId = null;
        saveDb();
        refreshStatus();
        refreshPropBar();
        nllLog("Deleted 1 shape(s)");
      }
    }
    return;
  }
  if (mapped.tool) {
    const menu = e.target.closest('[data-name="menu-inner"], [role="menu"]');
    if (menu) {
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    }
    selectTool(mapped.tool);
  }
}

for (const evtName of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) {
  window.addEventListener(evtName, handleTvToolbarEvent, true);
}

function selectTool(id) {
  if (state.tool !== id) nllLog(`Tool: ${id}`);
  state.tool = id;
  state.pathDraft = null;
  state.draft = null;
  state.drag = null;
  if (id === "cursor" || id === "eraser") state.drawCrosshair = null;
  overlay.style.pointerEvents = id === "cursor" ? "none" : "auto";
  overlay.style.cursor = id === "cursor" ? "default" : id === "eraser" ? "not-allowed" : "crosshair";
  refreshStatus();
  if (typeof refreshFavBar === "function") refreshFavBar();
}

function refreshStatus() {
  const toolLabel = state.nativeTvMode ? "TradingView" : trTool(state.tool);
  const count = getShapes().length;
  const activeCol = state.nativeTvMode ? "#ff9800" : state.tool === "cursor" ? "#e0e3eb" : "#5b9cf6";
  pillText.innerHTML = `<span style="color:${activeCol}">${toolLabel}</span> <span class="tvd-pill-sub">(${count})</span>`;
  pillText.title = `${state.ticker} · ${count} drawings`;
  modeSwitchBtn.textContent = state.nativeTvMode ? "TV" : "Overlay";
  modeSwitchBtn.style.background = state.nativeTvMode ? "rgba(255, 152, 0, 0.18)" : "rgba(41, 98, 255, 0.2)";
  modeSwitchBtn.style.color = state.nativeTvMode ? "#ff9800" : "#6897ff";
  pillMagBtn.classList.toggle("active", !!state.magnet);
  pillMagBtn.style.color = !state.magnet ? "#8a8f9b" : state.magnetMode === "strong" ? "#ff9800" : "#6897ff";
  pillMagBtn.style.background = !state.magnet ? "transparent" : state.magnetMode === "strong" ? "rgba(255, 152, 0, 0.18)" : "rgba(41, 98, 255, 0.2)";
  pillMagBtn.title = !state.magnet ? "Magnet: Off" : state.magnetMode === "strong" ? "Magnet: Strong" : "Magnet: Weak";
  stayToggleBtn.textContent = tr("stayBadge");
  stayToggleBtn.title = tr("stayMode");
  stayToggleBtn.style.background = state.config.stayInDrawingMode ? "rgba(41, 98, 255, 0.2)" : "transparent";
  stayToggleBtn.style.color = state.config.stayInDrawingMode ? "#6897ff" : "#8a8f9b";
}

function refreshPropBar() {
  const s = getSelectedShape();
  if (!s || !state.visible) {
    propBar.style.display = "none";
    return;
  }
  propBar.style.display = "flex";
  propColorSwatch.style.background = s.color || state.config.color;
  const hasFill = ["box", "circle", "ellipse", "triangle", "sector", "channel", "flatchannel", "disjointchannel", "regression", "fibo", "fibext", "fibchannel", "fibfan", "fibwedge", "gannbox", "pitchfork", "schiff", "modschiff", "inside", "xabcd", "cypher", "headshoulders", "threedrives", "long", "short", "text", "textnote", "pricenote", "note", "table", "callout", "comment", "pricelabel", "signpost"].includes(s.tool);
  propFillBtn.style.display = hasFill ? "inline-flex" : "none";
  propFillSwatch.style.background = s.fillColor || s.color || state.config.fillColor;
  propTextSwatch.style.background = s.textColor || "#d1d4dc";
  propWidthBtn.textContent = `— ${s.lineWidth || 2}px`;
  const st = s.lineStyle || "solid";
  propStyleBtn.textContent = st === "solid" ? "━━" : st === "dash" ? "╌╌" : "┄┄";
  propLockBtn.classList.toggle("active", !!s.locked);
}

function localXY(e) {
  return { x: e.clientX - chartRect.left, y: e.clientY - chartRect.top };
}

function clampToChart(x, y) {
  const w = chartRect.width || 1;
  const h = chartRect.height || 1;
  return {
    x: Math.max(0, Math.min(w, x)),
    y: Math.max(0, Math.min(h, y)),
  };
}

const TOOL_POINT_COUNTS = {
  channel: 3, flatchannel: 3, disjointchannel: 3, fibchannel: 3, fibtimeext: 3, fibwedge: 3,
  pitchfork: 3, schiff: 3, modschiff: 3, inside: 3, pitchfan: 3, fibext: 3, triangle: 3,
  sector: 3, curve: 3, arc: 3, rotatedrect: 3,
  abcd: 4, elliottabc: 4, elliottwxy: 4, doublecurve: 4,
  xabcd: 5, cypher: 5,
  elliott12345: 6, elliottabcde: 6, elliottwxyxz: 6,
  headshoulders: 7, threedrives: 7,
};

function applyMagnet(x, y, forceMagnet) {
  if (!state.magnet && !forceMagnet) return { x, y, snapped: false };
  const isStrong = (state.magnet && state.magnetMode === "strong") || (!state.magnet && forceMagnet);
  let bestX = x;
  let bestY = y;
  let snapped = false;
  const ohlc = magnetPoint(x, y);
  if (ohlc) {
    const d = Math.hypot(ohlc.x - x, ohlc.y - y);
    if (isStrong || d <= 32) {
      bestX = ohlc.x;
      bestY = ohlc.y;
      snapped = true;
    }
  }
  return { x: bestX, y: bestY, snapped };
}

function snapXToCandle(x) {
  const tv = tvChart();
  if (!tv) return x;
  const idx = Math.round(tv.ts.coordinateToFloatIndex(x));
  const bx = tv.ts.indexToCoordinate(idx);
  return Number.isFinite(bx) ? bx : x;
}

function snapSignpostToCandle(sx, sy) {
  const tv = tvChart();
  if (!tv) return { x: sx, y: sy, snapped: false };
  try {
    const bars = tv.series.bars();
    let idx = Math.round(tv.ts.coordinateToFloatIndex(sx));
    let bar = bars.valueAt(idx);
    if (!bar) {
      const firstIdx = typeof bars.firstIndex === "function" ? bars.firstIndex() : null;
      const lastIdx = typeof bars.lastIndex === "function" ? bars.lastIndex() : null;
      if (firstIdx != null && idx < firstIdx) idx = firstIdx;
      else if (lastIdx != null && idx > lastIdx) idx = lastIdx;
      bar = bars.valueAt(idx);
    }
    if (!bar) return { x: snapXToCandle(sx), y: sy, snapped: false };
    const bx = tv.ts.indexToCoordinate(idx);
    const ys = [bar[1], bar[2], bar[3], bar[4]]
      .map((p) => tv.ps.priceToCoordinate(p, tv.fv))
      .filter((v) => Number.isFinite(v));
    if (!Number.isFinite(bx) || !ys.length) return { x: snapXToCandle(sx), y: sy, snapped: false };
    const yHigh = Math.min(...ys);
    return { x: bx, y: yHigh, snapped: true };
  } catch {
    return { x: snapXToCandle(sx), y: sy, snapped: false };
  }
}

function applyShiftSnap(anchor, rawX, rawY, mag, shiftKey, tool) {
  const mx = mag ? mag.x : rawX;
  const my = mag ? mag.y : rawY;
  const mSnapped = !!(mag && mag.snapped);
  if (!shiftKey || !["trend", "ray", "ext", "arrow", "infoline", "trendangle", "channel", "flatchannel", "disjointchannel", "fibchannel"].includes(tool)) {
    const fx = shiftKey && !mSnapped ? snapXToCandle(mx) : mx;
    return { x: fx, y: my, snapPt: mSnapped ? { x: fx, y: my } : null };
  }
  const dx = rawX - anchor.x;
  const dy = rawY - anchor.y;
  const len = Math.hypot(dx, dy);
  if (len < 2) return { x: rawX, y: rawY, snapPt: null };
  const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
  if (Math.abs(Math.sin(ang)) < 0.01) {
    const hx = mSnapped ? mx : snapXToCandle(rawX);
    return { x: hx, y: anchor.y, snapPt: mSnapped ? { x: hx, y: anchor.y } : null };
  }
  if (Math.abs(Math.cos(ang)) < 0.01) {
    const vy = mSnapped ? my : rawY;
    return { x: anchor.x, y: vy, snapPt: mSnapped ? { x: anchor.x, y: vy } : null };
  }
  const sx = mSnapped ? mx : snapXToCandle(rawX);
  const sy = anchor.y + Math.sign(dy || 1) * Math.abs(sx - anchor.x);
  return { x: sx, y: sy, snapPt: mSnapped ? { x: sx, y: sy } : null };
}

function isChartAreaTarget(target) {
  if (!target || isUiTarget(target)) return false;
  if (
    target.closest(
      '[data-name="left-toolbar"], .layout__area--left, .layout__area--right, .layout__area--top, .layout__area--bottom, [data-name="menu-inner"], [role="menu"], [role="dialog"], [class*="floating-toolbar"], [class*="menuWrap"], [class*="popup"], [class*="toast"], [data-name="legend"]'
    )
  ) {
    return false;
  }
  return true;
}
function isUiTarget(target) {
  if (target && target.closest && target.closest(".tvd-inline-ta, #tvd-alerts-panel, #tvd-alert-toast-wrap")) return true;
  return (
    statusPill.contains(target) ||
    propBar.contains(target) ||
    popover.contains(target) ||
    modalBackdrop.contains(target)
  );
}

function removeDraftShape() {
  if (!state.draft) return;
  const arr = getShapes();
  const idx = arr.indexOf(state.draft.shape);
  if (idx !== -1) arr.splice(idx, 1);
  state.draft = null;
}

function tryStartHandleOrPointDrag(shape, rawX, rawY, shapes, selectOnHit) {
  if (shape.locked || state.config.lockAll) return false;
  const bh = hitTestBoxHandle(shape, rawX, rawY);
  if (bh) {
    if (selectOnHit) {
      setSingleSelection(shape.id);
      refreshPropBar();
    }
    if (shape.tool === "table" && shape._tableBounds) {
      state.drag = {
        mode: "tableHandle",
        shape,
        key: bh.key,
        origBounds: { ...shape._tableBounds },
        origColWidths: [...(shape._tableBounds.colWidths || [])],
        origRowHeights: [...(shape._tableBounds.rowHeights || [])],
        preDragSnap: JSON.stringify(shapes),
      };
    } else {
      const a = toScreenPt(shape.pts[0]);
      const b = toScreenPt(shape.pts[1] || shape.pts[0]);
      state.drag = {
        mode: "boxHandle",
        shape,
        key: bh.key,
        origMinX: Math.min(a.x, b.x),
        origMaxX: Math.max(a.x, b.x),
        origMinY: Math.min(a.y, b.y),
        origMaxY: Math.max(a.y, b.y),
        preDragSnap: JSON.stringify(shapes),
      };
    }
    setChartCursor(getBoxHandleCursor(bh.key));
    return true;
  }
  const ptIdx = hitTestPoint(shape, rawX, rawY);
  if (ptIdx === "tp" || ptIdx === "sl" || ptIdx === "lsWidth") {
    if (selectOnHit) {
      setSingleSelection(shape.id);
      refreshPropBar();
    }
    state.drag = { mode: ptIdx, shape, preDragSnap: JSON.stringify(shapes) };
    setChartCursor(ptIdx === "lsWidth" ? "ew-resize" : "ns-resize");
    return true;
  }
  if (["p2a", "p2b", "m1", "m2"].includes(ptIdx)) {
    if (selectOnHit) {
      setSingleSelection(shape.id);
      refreshPropBar();
    }
    state.drag = {
      mode: "channelHandle",
      shape,
      key: ptIdx,
      origPts: shape.pts.map(toScreenPt),
      preDragSnap: JSON.stringify(shapes),
    };
    setChartCursor(ptIdx === "m1" || ptIdx === "m2" ? "ns-resize" : "grabbing");
    return true;
  }
  if (ptIdx !== -1) {
    if (selectOnHit) {
      setSingleSelection(shape.id);
      refreshPropBar();
    }
    setChartCursor("grabbing");
    state.drag = { mode: "pt", shape, ptIdx, preDragSnap: JSON.stringify(shapes) };
    return true;
  }
  return false;
}

let suppressNextContextMenuUntil = 0;

window.addEventListener("contextmenu", (e) => {
  if (state.tool !== "cursor" || Date.now() < suppressNextContextMenuUntil) {
    e.preventDefault();
    e.stopPropagation();
    if (state.tool !== "cursor") {
      removeDraftShape();
      selectTool("cursor");
    }
  }
}, true);

overlay.addEventListener("contextmenu", (e) => {
  if (state.tool !== "cursor" || Date.now() < suppressNextContextMenuUntil) {
    e.preventDefault();
    e.stopPropagation();
    if (state.tool !== "cursor") {
      removeDraftShape();
      selectTool("cursor");
    }
  }
});

overlay.addEventListener("mousedown", (e) => {
  if (e.button === 2 && state.tool !== "cursor") {
    e.preventDefault();
    e.stopPropagation();
    suppressNextContextMenuUntil = Date.now() + 500;
    removeDraftShape();
    selectTool("cursor");
    return;
  }
  if (e.button !== 0) return;
  closePopover();
  const { x: rawX, y: rawY } = localXY(e);
  const { x, y } = applyMagnet(rawX, rawY, e.ctrlKey || e.metaKey);
  const shapes = getShapes();

  if (state.tool === "eraser") {
    for (let i = shapes.length - 1; i >= 0; i--) {
      if (hitTest(shapes[i], x, y)) {
        pushHistory();
        const removedId = shapes[i].id;
        shapes.splice(i, 1);
        if (state.selectedId === removedId) state.selectedId = null;
        saveDb();
        refreshStatus();
        refreshPropBar();
        nllLog("Deleted 1 shape(s)");
        break;
      }
    }
    return;
  }

  if (state.tool === "path" || state.tool === "polyline" || state.tool === "pattern" || state.tool === "ghostfeed") {
    if (!state.pathDraft) {
      pushHistory();
      state.pathDraft = buildShapeFromPreset(state.tool, [toChartPt(x, y), toChartPt(x, y)]);
      shapes.push(state.pathDraft);
    } else {
      state.pathDraft.pts.push(toChartPt(x, y));
    }
    saveDb();
    refreshStatus();
    return;
  }

  if (state.tool === "fvg") {
    const tv = tvChart();
    if (!tv || !tv.series || typeof tv.series.bars !== "function") return;
    const idx = Math.round(tv.ts.coordinateToFloatIndex(rawX));
    const bars = tv.series.bars();
    const lastIdx = typeof bars.lastIndex === "function" ? bars.lastIndex() : idx + 1;
    const safeLastIdx = Number.isFinite(lastIdx) && lastIdx >= idx + 1 ? lastIdx : idx + 1;

    function detectFvgAt(midIdx) {
      const barLeft = bars.valueAt(midIdx - 1);
      const barMid = bars.valueAt(midIdx);
      const barRight = bars.valueAt(midIdx + 1);
      if (!barLeft || !barMid || !barRight) return null;
      const leftHigh = barLeft[2];
      const leftLow = barLeft[3];
      const rightHigh = barRight[2];
      const rightLow = barRight[3];
      if (!Number.isFinite(leftHigh) || !Number.isFinite(leftLow) || !Number.isFinite(rightHigh) || !Number.isFinite(rightLow)) return null;
      let topPrice = null;
      let bottomPrice = null;
      let isBullish = false;
      if (rightLow > leftHigh) {
        topPrice = rightLow;
        bottomPrice = leftHigh;
        isBullish = true;
      } else if (rightHigh < leftLow) {
        topPrice = leftLow;
        bottomPrice = rightHigh;
        isBullish = false;
      } else {
        return null;
      }
      let endIdx = safeLastIdx;
      let touched = false;
      for (let j = midIdx + 2; j <= safeLastIdx; j++) {
        const b = bars.valueAt(j);
        if (!b || !Number.isFinite(b[2]) || !Number.isFinite(b[3])) continue;
        if (isBullish ? b[3] <= topPrice : b[2] >= bottomPrice) {
          endIdx = j;
          touched = true;
          break;
        }
      }
      return { leftIdx: midIdx - 1, topPrice, bottomPrice, isBullish, touched, endIdx };
    }

    let tfLabel = "";
    try {
      const parsed = parseResolutionUnit(tv.c.resolution());
      if (parsed) {
        const prefixMap = { seconds: "s", minutes: "m", hours: "h", days: "d", weeks: "w", months: "mn" };
        const p = prefixMap[parsed.unit] || "";
        if (p) tfLabel = `${p}${parsed.value}`;
      }
    } catch {}
    const labelText = tfLabel ? `fvg ${tfLabel}` : "fvg";

    if (e.ctrlKey || e.metaKey) {
      const found = [];
      // Exclude the currently forming last candle (safeLastIdx); stop at mid = safeLastIdx - 2
      for (let mid = idx; mid <= safeLastIdx - 2; mid++) {
        const f = detectFvgAt(mid);
        if (!f || f.touched) continue;
        const tLeft = barIndexToTime(tv, f.leftIdx);
        const tRight = barIndexToTime(tv, f.endIdx + 1);
        if (tLeft == null || tRight == null) continue;
        const dup = shapes.some((sh) =>
          sh.tool === "box" &&
          Array.isArray(sh.pts) &&
          sh.pts.length >= 2 &&
          sh.pts[0]?.time === tLeft &&
          sh.pts[0]?.price === f.topPrice &&
          sh.pts[1]?.price === f.bottomPrice
        );
        if (dup) continue;
        found.push({ tLeft, tRight, topPrice: f.topPrice, bottomPrice: f.bottomPrice });
      }
      nllLog(`FVG batch (Ctrl+Click): found=${found.length} from=${idx} to=${safeLastIdx}`);
      if (found.length) {
        pushHistory();
        const createdIds = [];
        for (const f of found) {
          const s = buildShapeFromPreset("box", [
            { time: f.tLeft, price: f.topPrice },
            { time: f.tRight, price: f.bottomPrice },
          ]);
          s.text = labelText;
          shapes.push(s);
          createdIds.push(s.id);
        }
        state.selectedIds = new Set(createdIds);
        state.selectedId = createdIds[createdIds.length - 1];
        saveDb();
        refreshStatus();
        refreshPropBar();
      }
      if (!state.config.stayInDrawingMode) selectTool("cursor");
      return;
    }

    const fvg = detectFvgAt(idx);
    if (!fvg) return;
    const tLeft = barIndexToTime(tv, fvg.leftIdx);
    const tRight = barIndexToTime(tv, fvg.touched ? fvg.endIdx : fvg.endIdx + 1);
    nllLog(`FVG: idx=${idx} end=${fvg.endIdx} last=${safeLastIdx} touched=${fvg.touched}`);
    if (tLeft == null || tRight == null) return;
    pushHistory();
    const s = buildShapeFromPreset("box", [
      { time: tLeft, price: fvg.topPrice },
      { time: tRight, price: fvg.bottomPrice },
    ]);
    s.text = labelText;
    shapes.push(s);
    setSingleSelection(s.id);
    saveDb();
    refreshStatus();
    refreshPropBar();
    if (!state.config.stayInDrawingMode) selectTool("cursor");
    return;
  }

  if (state.tool === "long" || state.tool === "short") {
    const tv = tvChart();
    if (!tv) return;
    const isLong = state.tool === "long";
    const defW = 140;
    const defRiskPx = 45;
    const pt0 = toChartPt(x, y);
    const pt1 = toChartPt(x + defW, isLong ? y + defRiskPx : y - defRiskPx);
    if (pt0.time == null || pt0.price == null || pt1.time == null || pt1.price == null) return;
    pushHistory();
    const s = buildShapeFromPreset(state.tool, [pt0, pt1]);
    s.rrRatio = 2;
    shapes.push(s);
    setSingleSelection(s.id);
    saveDb();
    refreshStatus();
    refreshPropBar();
    if (!state.config.stayInDrawingMode) selectTool("cursor");
    return;
  }

  if (["hline", "hray", "vline", "cross", "arrowup", "arrowdown", "pricelabel", "anchoredvwap", "anchoredvp", "text", "note", "comment", "signpost", "flag", "table"].includes(state.tool)) {
    pushHistory();
    const placePt = state.tool === "signpost" ? snapSignpostToCandle(rawX, rawY) : { x, y };
    const s = buildShapeFromPreset(state.tool, [toChartPt(placePt.x, placePt.y)]);
    if (s.tool === "table") s._activeCell = { r: 0, c: 0 };
    shapes.push(s);
    setSingleSelection(s.id);
    saveDb();
    refreshStatus();
    refreshPropBar();
    if (!state.config.stayInDrawingMode) selectTool("cursor");
    if (["text", "note", "comment", "signpost"].includes(s.tool)) {
      const cx = e.clientX;
      const cy = e.clientY;
      requestAnimationFrame(() => openInlineShapeTextEditor(s, cx, cy, { isNew: true }));
    }
    return;
  }

  if (state.draft) {
    const s = state.draft.shape;
    const reqPts = TOOL_POINT_COUNTS[s.tool] || 2;
    if (state.draft.step < reqPts - 1) {
      s.pts[state.draft.step] = toChartPt(x, y);
      s.pts[state.draft.step + 1] = toChartPt(x, y);
      state.draft.step += 1;
      return;
    }
    if (reqPts > 2) {
      s.pts[state.draft.step] = toChartPt(x, y);
    } else {
      const anchor = toScreenPt(s.pts[0]);
      const snapped = applyShiftSnap(anchor, rawX, rawY, mag, e.shiftKey, s.tool);
      s.pts[1] = toChartPt(snapped.x, snapped.y);
    }
    state.draft = null;
    saveDb();
    refreshStatus();
    refreshPropBar();
    if (!state.config.stayInDrawingMode) selectTool("cursor");
    if (["callout", "textnote"].includes(s.tool)) {
      const cx = e.clientX;
      const cy = e.clientY;
      requestAnimationFrame(() => openInlineShapeTextEditor(s, cx, cy, { isNew: true }));
    }
    return;
  }

  pushHistory();
  const pt = toChartPt(x, y);
  const s = buildShapeFromPreset(state.tool, [pt, { ...pt }]);
  shapes.push(s);
  setSingleSelection(s.id);
  if (state.tool === "brush" || state.tool === "highlighter") {
    state.drag = { mode: "new", shape: s };
  } else {
    state.draft = { shape: s, step: 1, startX: e.clientX, startY: e.clientY, moved: false };
  }
  refreshStatus();
  refreshPropBar();
});

overlay.addEventListener("dblclick", () => {
  if (state.pathDraft) {
    state.pathDraft.pts.pop();
    state.pathDraft = null;
    saveDb();
    refreshStatus();
    if (!state.config.stayInDrawingMode) selectTool("cursor");
  }
});

window.addEventListener(
  "mousedown",
  (e) => {
    if (popover.style.display === "block" && !popover.contains(e.target)) {
      closePopover();
    }
    if (!state.nativeTvMode && state.tool !== "cursor" && !isUiTarget(e.target) && !isInsideChart(e.clientX, e.clientY) && !mapTvControl(e.target, e.clientX)) {
      selectTool("cursor");
      return;
    }
    if (state.replay && state.replay.picking && e.button === 0 && isChartAreaTarget(e.target) && isInsideChart(e.clientX, e.clientY)) {
      const tv = tvChart();
      if (tv) {
        const { x: rawX } = localXY(e);
        const idx = Math.round(tv.ts.coordinateToFloatIndex(rawX));
        e.stopPropagation();
        e.preventDefault();
        setReplayCut(idx);
        return;
      }
    }
    if (state.nativeTvMode || state.tool !== "cursor" || e.button !== 0 || !state.visible || state.drawingsHidden) return;
    if (!isChartAreaTarget(e.target) || !isInsideChart(e.clientX, e.clientY)) return;

    const { x: rawX, y: rawY } = localXY(e);
    const isCtrl = e.ctrlKey || e.metaKey;
    const { x, y } = applyMagnet(rawX, rawY, isCtrl);
    const shapes = getShapes();

    if (isCtrl) {
      e.stopPropagation();
      e.preventDefault();
      for (let i = shapes.length - 1; i >= 0; i--) {
        if (hitTest(shapes[i], rawX, rawY)) {
          const id = shapes[i].id;
          if (state.selectedIds.has(id)) {
            state.selectedIds.delete(id);
            if (state.selectedId === id) state.selectedId = Array.from(state.selectedIds)[0] || null;
          } else {
            state.selectedIds.add(id);
            state.selectedId = id;
          }
          refreshPropBar();
          return;
        }
      }
      state.selectBox = { startX: rawX, startY: rawY, curX: rawX, curY: rawY, baseIds: e.shiftKey ? new Set(state.selectedIds) : new Set() };
      if (!e.shiftKey) clearSelection();
      refreshPropBar();
      return;
    }

    const sel = getSelectedShape();
    if (sel && state.selectedIds.size <= 1 && tryStartHandleOrPointDrag(sel, rawX, rawY, shapes, false)) {
      e.stopPropagation();
      e.preventDefault();
      return;
    }

    const INLINE_TEXT_HINT_TOOLS = ["trend", "infoline", "box", "circle", "ellipse", "triangle", "channel", "flatchannel", "disjointchannel", "hline", "hray", "vline"];
    for (let i = shapes.length - 1; i >= 0; i--) {
      const hit = shapes[i];
      if (tryStartHandleOrPointDrag(hit, rawX, rawY, shapes, true)) {
        e.stopPropagation();
        e.preventDefault();
        return;
      }
      const addTextHit =
        !hit.locked &&
        !state.config.lockAll &&
        state.selectedIds.has(hit.id) &&
        (hit.text || state.hoverId === hit.id) &&
        INLINE_TEXT_HINT_TOOLS.includes(hit.tool) &&
        typeof hitTestShapeText === "function" &&
        hitTestShapeText(hit, rawX, rawY);
      if (addTextHit) {
        e.stopPropagation();
        e.preventDefault();
        openInlineShapeTextEditor(hit, e.clientX, e.clientY);
        return;
      }
      if (hitTest(hit, rawX, rawY)) {
        e.stopPropagation();
        e.preventDefault();
        if (hit.tool === "table") {
          const cell = hitTestTableCell(hit, rawX, rawY);
          if (cell) hit._activeCell = cell;
        }
        if (e.altKey && ["trend", "infoline", "box", "circle", "ellipse", "triangle", "channel", "flatchannel", "disjointchannel", "hline", "hray", "vline", "text", "textnote", "pricenote", "note", "callout", "comment", "signpost", "table"].includes(hit.tool)) {
          setSingleSelection(hit.id);
          refreshPropBar();
          const cellOpts = hit.tool === "table" ? { row: hit._activeCell?.r ?? 0, col: hit._activeCell?.c ?? 0 } : undefined;
          openInlineShapeTextEditor(hit, e.clientX, e.clientY, cellOpts);
          return;
        }
        if (!state.selectedIds.has(hit.id)) {
          setSingleSelection(hit.id);
          refreshPropBar();
          return;
        }
        state.selectedId = hit.id;
        refreshPropBar();
        const movingShapes = getSelectedShapes().filter((sh) => !sh.locked && !state.config.lockAll);
        if (movingShapes.length) {
          setChartCursor("grabbing");
          state.drag = {
            mode: "move",
            shape: hit,
            startX: rawX,
            startY: rawY,
            preDragSnap: JSON.stringify(shapes),
            origAll: movingShapes.map((sh) => ({ shape: sh, origScreenPts: sh.pts.map(toScreenPt) })),
          };
        }
        return;
      }
    }

    if (state.selectedId || state.selectedIds.size) {
      clearSelection();
      refreshPropBar();
    }
  },
  true
);

window.addEventListener(
  "dblclick",
  (e) => {
    if (state.nativeTvMode || state.tool !== "cursor" || !state.visible || state.drawingsHidden) return;
    if (!isChartAreaTarget(e.target) || !isInsideChart(e.clientX, e.clientY)) return;
    const { x: rawX, y: rawY } = localXY(e);
    const mag = applyMagnet(rawX, rawY, e.ctrlKey || e.metaKey);
    const x = mag.x;
    const y = mag.y;
    const shapes = getShapes();
    for (let i = shapes.length - 1; i >= 0; i--) {
      const sh = shapes[i];
      const canInlineText = ["trend", "infoline", "box", "circle", "ellipse", "triangle", "channel", "flatchannel", "disjointchannel", "hline", "hray", "vline", "text", "textnote", "pricenote", "note", "callout", "comment", "signpost"].includes(sh.tool);
      const textHit = canInlineText && hitTestShapeText(sh, rawX, rawY);
      if (hitTest(sh, x, y) || textHit) {
        e.stopPropagation();
        e.preventDefault();
        const hit = sh;
        setSingleSelection(hit.id);
        refreshPropBar();
        if (hit.tool === "table") {
          const cell = hitTestTableCell(hit, rawX, rawY) || { r: 0, c: 0 };
          hit._activeCell = cell;
          openInlineShapeTextEditor(hit, e.clientX, e.clientY, { row: cell.r, col: cell.c });
        } else if (canInlineText || textHit) {
          openInlineShapeTextEditor(hit, e.clientX, e.clientY);
        } else {
          openSettingsModal(hit);
        }
        return;
      }
    }
  },
  true
);

const cursorStyleEl = document.createElement("style");
cursorStyleEl.id = "tvd-cursor-style";
document.head.appendChild(cursorStyleEl);
let lastChartCursor = "";

function setChartCursor(cur) {
  if (cur === lastChartCursor) return;
  lastChartCursor = cur;
  cursorStyleEl.textContent = cur
    ? `.chart-gui-wrapper, .chart-gui-wrapper *, .layout__area--center canvas { cursor: ${cur} !important; }`
    : "";
}

function getBoxHandleCursor(key) {
  if (key === "nw" || key === "se") return "nwse-resize";
  if (key === "ne" || key === "sw") return "nesw-resize";
  if (key === "n" || key === "s") return "ns-resize";
  if (key === "w" || key === "e") return "ew-resize";
  return "pointer";
}

function getPointCursor(shape, ptIdx) {
  if (ptIdx === "tp" || ptIdx === "sl" || shape.tool === "hline" || shape.tool === "hray") return "ns-resize";
  if (ptIdx === "lsWidth") return "ew-resize";
  if (shape.tool === "vline" || shape.tool === "daterange") return "ew-resize";
  return "pointer";
}

function resolveHoverState(shapes, sx, sy) {
  const sel = getSelectedShape();
  if (sel && isShapeVisibleOnTf(sel) && state.selectedIds.size <= 1 && !sel.locked && !state.config.lockAll) {
    const bh = hitTestBoxHandle(sel, sx, sy);
    if (bh) return { hoverId: sel.id, cursor: getBoxHandleCursor(bh.key) };
    const ptIdx = hitTestPoint(sel, sx, sy);
    if (ptIdx !== -1) return { hoverId: sel.id, cursor: getPointCursor(sel, ptIdx) };
  }
  for (let i = shapes.length - 1; i >= 0; i--) {
    const sh = shapes[i];
    if (!isShapeVisibleOnTf(sh)) continue;
    if (!sh.locked && !state.config.lockAll) {
      const bh = hitTestBoxHandle(sh, sx, sy);
      if (bh) return { hoverId: sh.id, cursor: getBoxHandleCursor(bh.key) };
      const ptIdx = hitTestPoint(sh, sx, sy);
      if (ptIdx !== -1) return { hoverId: sh.id, cursor: getPointCursor(sh, ptIdx) };
    }
    const isShapeTextVisible = sh.text || (state.selectedIds.has(sh.id) && state.hoverId === sh.id);
    if (isShapeTextVisible && typeof hitTestShapeText === "function" && hitTestShapeText(sh, sx, sy) && !["text", "textnote", "pricenote", "note", "callout", "comment", "signpost"].includes(sh.tool)) {
      return { hoverId: sh.id, cursor: sh.locked || state.config.lockAll ? "default" : "text" };
    }
    if (hitTest(sh, sx, sy)) {
      return { hoverId: sh.id, cursor: sh.locked || state.config.lockAll ? "pointer" : "grab" };
    }
  }
  return { hoverId: null, cursor: "" };
}

window.addEventListener(
  "mousemove",
  (e) => {
    const raw = localXY(e);
    const rawX = raw.x;
    const rawY = raw.y;
    const clamped = clampToChart(rawX, rawY);
    if (!state.nativeTvMode && state.tool !== "cursor" && state.tool !== "eraser" && isInsideChart(e.clientX, e.clientY)) {
      state.drawCrosshair = { x: clamped.x, y: clamped.y };
    } else {
      state.drawCrosshair = null;
    }
    if (state.replay && state.replay.picking) {
      const tv = tvChart();
      if (tv) {
        const bars = tv.series.bars();
        const idx = Math.max(bars.firstIndex(), Math.min(bars.lastIndex(), Math.round(tv.ts.coordinateToFloatIndex(clamped.x))));
        state.replay.hoverIdx = idx;
        setChartCursor("col-resize");
      }
      return;
    }
    const mag = applyMagnet(clamped.x, clamped.y, e.ctrlKey || e.metaKey);
    const x = mag.x;
    const y = mag.y;
    if (state.selectBox) {
      state.magnetSnap = null;
      state.selectBox.curX = rawX;
      state.selectBox.curY = rawY;
      const minX = Math.min(state.selectBox.startX, rawX);
      const maxX = Math.max(state.selectBox.startX, rawX);
      const minY = Math.min(state.selectBox.startY, rawY);
      const maxY = Math.max(state.selectBox.startY, rawY);
      const nextSet = new Set(state.selectBox.baseIds);
      for (const sh of getShapes()) {
        if (shapeIntersectsBox(sh, minX, maxX, minY, maxY)) nextSet.add(sh.id);
      }
      state.selectedIds = nextSet;
      state.selectedId = Array.from(nextSet)[0] || null;
      return;
    }
    if (state.pathDraft) {
      state.magnetSnap = mag.snapped ? { x, y } : null;
      const pts = state.pathDraft.pts;
      pts[pts.length - 1] = toChartPt(e.shiftKey ? snapXToCandle(x) : x, y);
      return;
    }
    if (state.draft) {
      const s = state.draft.shape;
      state.magnetSnap = mag.snapped ? { x, y } : null;
      if (Math.hypot(e.clientX - state.draft.startX, e.clientY - state.draft.startY) > 6) {
        state.draft.moved = true;
      }
      const reqPts = TOOL_POINT_COUNTS[s.tool] || 2;
      if (reqPts > 2 && state.draft.step >= 2) {
        s.pts[state.draft.step] = toChartPt(e.shiftKey ? snapXToCandle(x) : x, y);
      } else {
        const anchor = toScreenPt(s.pts[0]);
        const snapped = applyShiftSnap(anchor, clamped.x, clamped.y, mag, e.shiftKey, s.tool);
        state.magnetSnap = snapped.snapPt;
        s.pts[1] = toChartPt(snapped.x, snapped.y);
      }
      return;
    }
    if (state.drag) {
      const s = state.drag.shape;
      if (state.drag.mode === "new") {
        if (s.tool === "brush" || s.tool === "highlighter") {
          state.magnetSnap = null;
          const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
          for (const ce of evs) {
            const lp = clampToChart(ce.clientX - chartRect.left, ce.clientY - chartRect.top);
            const lastPt = s.pts[s.pts.length - 1];
            if (lastPt) {
              const lsp = toScreenPt(lastPt);
              if (Math.hypot(lp.x - lsp.x, lp.y - lsp.y) < 2.5) continue;
            }
            s.pts.push(toChartPt(lp.x, lp.y));
          }
        } else {
          const anchor = toScreenPt(s.pts[0]);
          const snapped = applyShiftSnap(anchor, clamped.x, clamped.y, mag, e.shiftKey, s.tool);
          state.magnetSnap = snapped.snapPt;
          s.pts[1] = toChartPt(snapped.x, snapped.y);
        }
      } else if (state.drag.mode === "tp") {
        state.magnetSnap = mag.snapped ? { x, y } : null;
        const a = toScreenPt(s.pts[0]);
        const b = toScreenPt(s.pts[1] || s.pts[0]);
        const riskPx = Math.max(Math.abs(b.y - a.y), 14);
        const tpPx = s.tool === "long" ? Math.max(8, a.y - y) : Math.max(8, y - a.y);
        s.rrRatio = Math.max(0.1, Number((tpPx / riskPx).toFixed(2)));
      } else if (state.drag.mode === "sl") {
        state.magnetSnap = mag.snapped ? { x, y } : null;
        const a = toScreenPt(s.pts[0]);
        const b = toScreenPt(s.pts[1] || s.pts[0]);
        const isLong = s.tool === "long";
        const oldRiskPx = Math.max(Math.abs(b.y - a.y), 14);
        const oldTpPx = oldRiskPx * (s.rrRatio || 2);
        const tpY = isLong ? a.y - oldTpPx : a.y + oldTpPx;
        const slY = isLong ? Math.max(a.y + 14, y) : Math.min(a.y - 14, y);
        const newRiskPx = Math.max(14, Math.abs(slY - a.y));
        const newTpPx = Math.max(14, Math.abs(tpY - a.y));
        s.pts[1] = toChartPt(b.x, slY);
        s.rrRatio = Math.max(0.05, Number((newTpPx / newRiskPx).toFixed(2)));
      } else if (state.drag.mode === "lsWidth") {
        state.magnetSnap = null;
        const a = toScreenPt(s.pts[0]);
        const b = toScreenPt(s.pts[1] || s.pts[0]);
        const nx = Math.max(a.x + 50, x);
        s.pts[1] = toChartPt(nx, b.y);
      } else if (state.drag.mode === "tableHandle") {
        state.magnetSnap = null;
        const ob = state.drag.origBounds;
        const k = state.drag.key;
        let nx = ob.x;
        let ny = ob.y;
        let nw = ob.w;
        let nh = ob.h;
        if (k.includes("e")) nw = Math.max(90, rawX - ob.x);
        if (k.includes("w")) {
          const right = ob.x + ob.w;
          nx = Math.min(rawX, right - 90);
          nw = right - nx;
        }
        if (k.includes("s")) nh = Math.max(48, rawY - ob.y);
        if (k.includes("n")) {
          const bot = ob.y + ob.h;
          ny = Math.min(rawY, bot - 48);
          nh = bot - ny;
        }
        const scaleX = nw / Math.max(1, ob.w);
        const scaleY = nh / Math.max(1, ob.h);
        s.columnWidths = state.drag.origColWidths.map((w) => Math.max(32, Math.round(w * scaleX)));
        s.rowHeights = state.drag.origRowHeights.map((h) => Math.max(24, Math.round(h * scaleY)));
        s.pts[0] = toChartPt(nx, ny);
      } else if (state.drag.mode === "boxHandle") {
        state.magnetSnap = mag.snapped ? { x, y } : null;
        let x1 = state.drag.origMinX;
        let x2 = state.drag.origMaxX;
        let y1 = state.drag.origMinY;
        let y2 = state.drag.origMaxY;
        const k = state.drag.key;
        if (k.includes("w")) x1 = e.shiftKey ? snapXToCandle(x) : x;
        if (k.includes("e")) x2 = e.shiftKey ? snapXToCandle(x) : x;
        if (k.includes("n")) y1 = y;
        if (k.includes("s")) y2 = y;
        s.pts[0] = toChartPt(x1, y1);
        s.pts[1] = toChartPt(x2, y2);
      } else if (state.drag.mode === "channelHandle") {
        const [oa, ob, oc] = state.drag.origPts;
        const key = state.drag.key;
        state.magnetSnap = mag.snapped ? { x, y } : null;
        if (s.tool === "channel" || s.tool === "fibchannel") {
          if (key === "m1") {
            const deltaY = y - (oa.y + ob.y) / 2;
            s.pts[0] = toChartPt(oa.x, oa.y + deltaY);
            s.pts[1] = toChartPt(ob.x, ob.y + deltaY);
          } else if (key === "m2") {
            const { p2a, p2b } = getChannelGeometry(s, oa, ob, oc);
            const deltaY = y - (p2a.y + p2b.y) / 2;
            s.pts[2] = toChartPt(oc.x, oc.y + deltaY);
          } else if (key === "p2a") {
            s.pts[0] = toChartPt(x, oa.y);
            s.pts[2] = toChartPt(x, y);
          } else if (key === "p2b") {
            s.pts[1] = toChartPt(x, ob.y);
            s.pts[2] = toChartPt(x, y);
          }
        } else if (s.tool === "flatchannel") {
          if (key === "p2a") {
            s.pts[0] = toChartPt(x, oa.y);
            s.pts[2] = toChartPt(x, y);
          } else if (key === "p2b") {
            s.pts[1] = toChartPt(x, ob.y);
            s.pts[2] = toChartPt(x, y);
          }
        } else if (s.tool === "disjointchannel") {
          if (key === "p2a") {
            s.pts[0] = toChartPt(x, oa.y);
            s.pts[2] = toChartPt(x, y);
          } else if (key === "p2b") {
            s.pts[1] = toChartPt(x, ob.y);
            s.pts[2] = toChartPt(oc.x, y + (ob.y - oa.y));
          }
        }
        setChartCursor(key === "m1" || key === "m2" ? "ns-resize" : "grabbing");
      } else if (state.drag.mode === "pt") {
        let nx = x, ny = y;
        if ((s.tool === "long" || s.tool === "short") && state.drag.ptIdx === 0) {
          state.magnetSnap = mag.snapped ? { x, y } : null;
          if (e.shiftKey) nx = snapXToCandle(x);
          const a = toScreenPt(s.pts[0]);
          const b = toScreenPt(s.pts[1] || s.pts[0]);
          const isLong = s.tool === "long";
          const oldRiskPx = Math.max(Math.abs(b.y - a.y), 14);
          const oldTpPx = oldRiskPx * (s.rrRatio || 2);
          let tpY = isLong ? a.y - oldTpPx : a.y + oldTpPx;
          let slY = isLong ? a.y + oldRiskPx : a.y - oldRiskPx;
          const rightX = Math.max(nx + 50, b.x);
          const minGap = 14;
          if (isLong) {
            if (slY - ny < minGap) slY = ny + minGap;
            if (ny - tpY < minGap) tpY = ny - minGap;
          } else {
            if (ny - slY < minGap) slY = ny - minGap;
            if (tpY - ny < minGap) tpY = ny + minGap;
          }
          const newRiskPx = Math.max(minGap, Math.abs(slY - ny));
          const newTpPx = Math.max(minGap, Math.abs(tpY - ny));
          s.pts[0] = toChartPt(nx, ny);
          s.pts[1] = toChartPt(rightX, slY);
          s.rrRatio = Math.max(0.05, Number((newTpPx / newRiskPx).toFixed(2)));
          setChartCursor("grabbing");
          return;
        }
        if (s.pts.length >= 2 && (state.drag.ptIdx === 0 || state.drag.ptIdx === 1)) {
          const anchor = toScreenPt(s.pts[state.drag.ptIdx === 0 ? 1 : 0]);
          const snapped = applyShiftSnap(anchor, clamped.x, clamped.y, mag, e.shiftKey, s.tool);
          state.magnetSnap = snapped.snapPt;
          nx = snapped.x;
          ny = snapped.y;
        } else {
          state.magnetSnap = mag.snapped ? { x, y } : null;
          if (e.shiftKey) nx = snapXToCandle(x);
        }
        s.pts[state.drag.ptIdx] = toChartPt(nx, ny);
        if (s.tool === "barspattern") s.patternBars = null;
        setChartCursor("grabbing");
      } else if (state.drag.mode === "move") {
        const dx = rawX - state.drag.startX;
        const dy = rawY - state.drag.startY;
        if (!state.drag.movedPastThreshold) {
          if (Math.hypot(dx, dy) < 6) return;
          state.drag.movedPastThreshold = true;
        }
        const moveItems = state.drag.origAll || [{ shape: s, origScreenPts: state.drag.origScreenPts }];
        const forceMag = e.ctrlKey || e.metaKey;
        if (moveItems.length === 1 && moveItems[0].origScreenPts.length === 1 && moveItems[0].shape.tool === "signpost") {
          const p0 = moveItems[0].origScreenPts[0];
          const snappedPt = snapSignpostToCandle(p0.x + dx, p0.y + dy);
          state.magnetSnap = snappedPt.snapped ? { x: snappedPt.x, y: snappedPt.y } : null;
          moveItems[0].shape.pts = [toChartPt(snappedPt.x, snappedPt.y)];
        } else if (moveItems.length === 1 && moveItems[0].origScreenPts.length === 1 && (state.magnet || forceMag)) {
          const p0 = moveItems[0].origScreenPts[0];
          const clampedPt = clampToChart(p0.x + dx, p0.y + dy);
          const snappedPt = applyMagnet(clampedPt.x, clampedPt.y, forceMag);
          state.magnetSnap = snappedPt.snapped ? { x: snappedPt.x, y: snappedPt.y } : null;
          moveItems[0].shape.pts = [toChartPt(snappedPt.x, snappedPt.y)];
        } else {
          state.magnetSnap = null;
          const tv = e.shiftKey ? tvChart() : null;
          const dBars = tv ? Math.round(tv.ts.coordinateToFloatIndex(rawX)) - Math.round(tv.ts.coordinateToFloatIndex(state.drag.startX)) : null;
          for (const item of moveItems) {
            item.shape.pts = item.origScreenPts.map((p) => {
              let nx = p.x + dx;
              if (tv && dBars !== null) {
                const bx = tv.ts.indexToCoordinate(Math.round(tv.ts.coordinateToFloatIndex(p.x)) + dBars);
                if (Number.isFinite(bx)) nx = bx;
              }
              return toChartPt(nx, p.y + dy);
            });
          }
        }
        setChartCursor("grabbing");
      }
      return;
    }
    if (!state.nativeTvMode && state.tool !== "cursor" && isInsideChart(e.clientX, e.clientY)) {
      if (state.tool === "fvg") {
        state.magnetSnap = null;
      } else if (state.tool === "signpost") {
        const sp = snapSignpostToCandle(rawX, rawY);
        state.magnetSnap = sp.snapped ? { x: sp.x, y: sp.y } : null;
      } else {
        state.magnetSnap = mag.snapped ? { x, y } : null;
      }
    } else {
      state.magnetSnap = null;
    }
    if (!state.nativeTvMode && state.tool === "cursor" && state.visible && !state.drawingsHidden && isInsideChart(e.clientX, e.clientY) && !isUiTarget(e.target)) {
      const hover = resolveHoverState(getShapes(), rawX, rawY);
      state.hoverId = hover.hoverId;
      setChartCursor(hover.cursor);
    } else {
      state.hoverId = null;
      setChartCursor("");
    }
  },
  true
);

window.addEventListener(
  "mouseup",
  () => {
    setChartCursor("");
    state.magnetSnap = null;
    if (state.selectBox) {
      state.selectBox = null;
      refreshPropBar();
      return;
    }
    if (state.draft && state.draft.moved && !(TOOL_POINT_COUNTS[state.draft.shape.tool] > 2)) {
      const doneShape = state.draft.shape;
      state.draft = null;
      saveDb();
      refreshStatus();
      refreshPropBar();
      if (!state.config.stayInDrawingMode) selectTool("cursor");
      if (["callout", "textnote"].includes(doneShape.tool)) {
        requestAnimationFrame(() => openInlineShapeTextEditor(doneShape, 0, 0, { isNew: true }));
      }
      return;
    }
    if (!state.drag) return;
    const mode = state.drag.mode;
    const preDragSnap = state.drag.preDragSnap;
    state.drag = null;
    if (preDragSnap && preDragSnap !== JSON.stringify(getShapes())) {
      pushHistory(preDragSnap);
    }
    saveDb();
    refreshStatus();
    refreshPropBar();
    if (mode === "new" && !state.config.stayInDrawingMode) {
      selectTool("cursor");
    }
  },
  true
);

window.addEventListener(
  "keydown",
  (e) => {
    if (!e.isTrusted) return;
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA" || e.target.isContentEditable)) {
      if (e.key === "Escape" && modalCtx) closeSettingsModal(false);
      return;
    }
    const sc = state.config.shortcuts || DEFAULT_SHORTCUTS;
    const combo = formatShortcutCombo(e);
    const matchSc = (id) => combo && sc[id] && combo.toLowerCase() === sc[id].toLowerCase();

    if (matchSc("toggleMode")) {
      e.preventDefault();
      e.stopImmediatePropagation();
      state.nativeTvMode = !state.nativeTvMode;
      if (state.nativeTvMode) selectTool("cursor");
      refreshStatus();
      return;
    }
    if (state.nativeTvMode) return;

    if (matchSc("openSettings")) {
      e.preventDefault();
      e.stopImmediatePropagation();
      openSettingsModal(null);
      return;
    }
    if (matchSc("toggleStay")) {
      e.preventDefault();
      e.stopImmediatePropagation();
      state.config.stayInDrawingMode = !state.config.stayInDrawingMode;
      saveConfig();
      refreshStatus();
      return;
    }
    if (matchSc("toggleMagnet")) {
      e.preventDefault();
      e.stopImmediatePropagation();
      state.magnet = !state.magnet;
      refreshStatus();
      return;
    }
    if (matchSc("toggleLockAll")) {
      e.preventDefault();
      e.stopImmediatePropagation();
      state.config.lockAll = !state.config.lockAll;
      saveConfig();
      refreshStatus();
      return;
    }
    if (matchSc("toggleHideAll")) {
      e.preventDefault();
      e.stopImmediatePropagation();
      state.drawingsHidden = !state.drawingsHidden;
      refreshStatus();
      return;
    }
    if (matchSc("cancelDraw") || e.key === "Escape") {
      if (modalCtx) {
        closeSettingsModal(false);
        return;
      }
      if (state.replay && state.replay.picking) {
        if (state.replay.cutTime != null) {
          state.replay.picking = false;
          refreshReplayBar();
        } else {
          stopReplay();
        }
        return;
      }
      removeDraftShape();
      state.selectBox = null;
      if (state.pathDraft && state.pathDraft.tool === "ghostfeed" && state.pathDraft.pts.length >= 3) {
        state.pathDraft.pts.pop();
        state.pathDraft = null;
        saveDb();
      } else {
        if (state.pathDraft) {
          const arr = getShapes();
          const idx = arr.indexOf(state.pathDraft);
          if (idx !== -1) arr.splice(idx, 1);
        }
        state.pathDraft = null;
      }
      clearSelection();
      refreshPropBar();
      selectTool("cursor");
      return;
    }
    if (state.replay && state.replay.active && !state.replay.picking && state.replay.cutTime != null && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (e.code === "Space") {
        e.preventDefault();
        e.stopImmediatePropagation();
        toggleReplayPlay();
        return;
      }
      if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && !state.selectedId && !state.selectedIds.size) {
        e.preventDefault();
        e.stopImmediatePropagation();
        stepReplay(e.key === "ArrowRight" ? 1 : -1);
        return;
      }
    }
    if ((matchSc("deleteSelected") || e.key === "Backspace") && (state.selectedId || state.selectedIds.size)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      const delSet = new Set(getSelectedShapes().map((s) => s.id));
      if (delSet.size) {
        pushHistory();
        state.db[state.ticker] = getShapes().filter((x) => !delSet.has(x.id));
        clearSelection();
        saveDb();
        refreshStatus();
        refreshPropBar();
        nllLog("Deleted 1 shape(s)");
      }
      return;
    }
    if (matchSc("undo")) {
      e.preventDefault();
      e.stopImmediatePropagation();
      undoAction();
      return;
    }
    const k = e.key.toLowerCase();
    if (matchSc("redo") || ((e.ctrlKey || e.metaKey) && k === "z" && e.shiftKey)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      redoAction();
      return;
    }
    if (matchSc("duplicate") && state.selectedId) {
      e.preventDefault();
      e.stopImmediatePropagation();
      propCloneBtn.click();
      return;
    }
    if (combo) {
      for (const [toolId, bound] of Object.entries(sc)) {
        if (GENERAL_SHORTCUT_IDS.includes(toolId) || !bound) continue;
        if (combo.toLowerCase() === bound.toLowerCase()) {
          e.preventDefault();
          e.stopImmediatePropagation();
          selectTool(toolId);
          return;
        }
      }
    }
  },
  true
);

(function installTvSnapshotHook() {
  if (HTMLCanvasElement.prototype.__nllHooked) return;
  HTMLCanvasElement.prototype.__nllHooked = true;
  let snapshotPendingUntil = 0;
  let snapshotMenuOpenUntil = 0;

  document.addEventListener(
    "pointerdown",
    (e) => {
      const target = e.target;
      if (!target || !target.closest) return;
      if (target.closest('[data-name="take-a-snapshot"], [aria-label*="snapshot" i]')) {
        snapshotMenuOpenUntil = Date.now() + 10000;
        snapshotPendingUntil = Date.now() + 4500;
      } else if (Date.now() < snapshotMenuOpenUntil) {
        snapshotPendingUntil = Date.now() + 4500;
      }
    },
    true
  );

  document.addEventListener(
    "keydown",
    (e) => {
      if (e.code === "KeyS" && (e.altKey || (e.ctrlKey && e.shiftKey))) {
        snapshotPendingUntil = Date.now() + 4500;
      }
    },
    true
  );

  function refineHorizontalOffset(tctx, targetCanvas, dx, dy, dw, dh) {
    if (!chartPane) return dx;
    let cctx = null;
    try { cctx = chartPane.getContext("2d"); } catch {}
    if (!cctx || !chartPane.width || !chartPane.height) return dx;
    const ratioX = dw / chartPane.width;
    const ratioY = dh / chartPane.height;
    if (Math.abs(ratioX - 1) > 0.08 || Math.abs(ratioY - 1) > 0.08) return dx;
    const pw = 48;
    const ph = 48;
    let bestSrc = null;
    let bestScore = -1;
    for (const fx of [0.35, 0.5, 0.65, 0.78]) {
      for (const fy of [0.35, 0.5, 0.65]) {
        const sx = Math.floor(chartPane.width * fx - pw / 2);
        const sy = Math.floor(chartPane.height * fy - ph / 2);
        if (sx < 0 || sy < 0 || sx + pw > chartPane.width || sy + ph > chartPane.height) continue;
        try {
          const data = cctx.getImageData(sx, sy, pw, ph).data;
          let score = 0;
          const r0 = data[0], g0 = data[1], b0 = data[2];
          for (let i = 0; i < data.length; i += 16) {
            score += Math.abs(data[i] - r0) + Math.abs(data[i + 1] - g0) + Math.abs(data[i + 2] - b0);
          }
          if (score > bestScore) {
            bestScore = score;
            bestSrc = { sx, sy, data };
          }
        } catch {
          return dx;
        }
      }
    }
    if (!bestSrc || bestScore < 400) return dx;
    const estX = Math.round(dx + bestSrc.sx * ratioX);
    const estY = Math.round(dy + bestSrc.sy * ratioY);
    const searchX = 16;
    const x0 = Math.max(0, estX - searchX);
    const x1 = Math.min(targetCanvas.width - pw, estX + searchX);
    if (x1 <= x0 || estY < 0 || estY + ph > targetCanvas.height) return dx;
    let tData = null;
    const tw = x1 - x0 + pw;
    try {
      tData = tctx.getImageData(x0, estY, tw, ph).data;
    } catch {
      return dx;
    }
    let bestSad = Infinity;
    let bestOx = 0;
    const sData = bestSrc.data;
    for (let cx = x0; cx <= x1; cx++) {
      let sad = 0;
      const ox = cx - x0;
      for (let py = 0; py < ph; py += 2) {
        const sRow = py * pw;
        const tRow = py * tw + ox;
        for (let px = 0; px < pw; px += 2) {
          const si = (sRow + px) * 4;
          const ti = (tRow + px) * 4;
          sad +=
            Math.abs(sData[si] - tData[ti]) +
            Math.abs(sData[si + 1] - tData[ti + 1]) +
            Math.abs(sData[si + 2] - tData[ti + 2]);
          if (sad >= bestSad) break;
        }
        if (sad >= bestSad) break;
      }
      if (sad < bestSad) {
        bestSad = sad;
        bestOx = cx - estX;
      }
    }
    return dx + bestOx;
  }

  function compositeOverlayOnto(targetCanvas) {
    if (!state.visible || state.drawingsHidden) return;
    if (!overlay || targetCanvas === overlay || targetCanvas.__nllComposited) return;
    if ("isConnected" in targetCanvas && targetCanvas.isConnected) return;
    if (Date.now() > snapshotPendingUntil) return;
    if (!chartRect.width || !chartRect.height || !overlay.width || !overlay.height) return;
    if (targetCanvas.width < chartRect.width * 0.8 || targetCanvas.height < chartRect.height * 0.8) return;
    const tctx = targetCanvas.getContext && targetCanvas.getContext("2d");
    if (!tctx) return;
    const oRect = overlay.getBoundingClientRect();
    if (!oRect.width || !oRect.height) return;
    let leftAxisWidth = 0;
    let topPaneTop = oRect.top;
    let bottomPaneBottom = oRect.bottom;
    for (const c of document.querySelectorAll("canvas")) {
      if (c === overlay || c === axisOverlay) continue;
      const cr = c.getBoundingClientRect();
      if (!cr.width || !cr.height) continue;
      if (
        cr.width >= 24 &&
        cr.width <= 180 &&
        Math.abs(cr.top - oRect.top) <= 3 &&
        Math.abs(cr.height - oRect.height) <= 3 &&
        Math.abs(cr.right - oRect.left) <= 4
      ) {
        leftAxisWidth = cr.width;
      }
      if (Math.abs(cr.left - oRect.left) <= 2 && Math.abs(cr.width - oRect.width) <= 2) {
        if (cr.top < topPaneTop) topPaneTop = cr.top;
        if (cr.bottom > bottomPaneBottom) bottomPaneBottom = cr.bottom;
      }
    }
    const rightAxisWidth = axisRect && axisRect.width ? axisRect.width : 0;
    const contentWidth = leftAxisWidth + oRect.width + rightAxisWidth;
    const contentHeight = Math.max(oRect.height, bottomPaneBottom - topPaneTop);
    const dpr = window.devicePixelRatio || 1;
    const rawScale = targetCanvas.width / contentWidth;
    const scale = Math.abs(rawScale - dpr) < 0.05 ? dpr : (Math.abs(rawScale - 1) < 0.05 ? 1 : rawScale);
    const extraH = targetCanvas.height / scale - contentHeight;
    let topOffsetPx = 0;
    if (extraH > 10) {
      topOffsetPx = Math.round((extraH >= 50 ? 27 : extraH * 0.4) * scale);
      try {
        const scanX = Math.floor(targetCanvas.width * 0.85);
        const startY = Math.max(2, Math.floor(14 * scale));
        const maxScanY = Math.min(Math.ceil(70 * scale), targetCanvas.height - 1);
        const img = tctx.getImageData(scanX, 0, 1, maxScanY).data;
        const baseIdx = 2 * 4;
        const r0 = img[baseIdx], g0 = img[baseIdx + 1], b0 = img[baseIdx + 2];
        for (let py = startY; py < maxScanY; py++) {
          const idx = py * 4;
          if (Math.abs(img[idx] - r0) + Math.abs(img[idx + 1] - g0) + Math.abs(img[idx + 2] - b0) > 4) {
            topOffsetPx = py;
            break;
          }
        }
      } catch {}
    }
    const dx = refineHorizontalOffset(tctx, targetCanvas, leftAxisWidth * scale, (oRect.top - topPaneTop) * scale + topOffsetPx, oRect.width * scale, oRect.height * scale);
    const dy = (oRect.top - topPaneTop) * scale + topOffsetPx;
    const dw = oRect.width * scale;
    const dh = oRect.height * scale;
    try {
      tctx.save();
      tctx.setTransform(1, 0, 0, 1, 0, 0);
      tctx.drawImage(overlay, dx, dy, dw, dh);
      tctx.restore();
      targetCanvas.__nllComposited = true;
    } catch {}
  }

  const origToDataURL = HTMLCanvasElement.prototype.toDataURL;
  HTMLCanvasElement.prototype.toDataURL = function (...args) {
    compositeOverlayOnto(this);
    return origToDataURL.apply(this, args);
  };

  const origToBlob = HTMLCanvasElement.prototype.toBlob;
  HTMLCanvasElement.prototype.toBlob = function (...args) {
    compositeOverlayOnto(this);
    return origToBlob.apply(this, args);
  };

  if (typeof OffscreenCanvas !== "undefined" && OffscreenCanvas.prototype.convertToBlob) {
    const origConvertToBlob = OffscreenCanvas.prototype.convertToBlob;
    OffscreenCanvas.prototype.convertToBlob = function (...args) {
      compositeOverlayOnto(this);
      return origConvertToBlob.apply(this, args);
    };
  }
})();

const TV_AD_STYLE_ID = "tvd-block-ads-style";
const TV_PAYWALL_FLAG = "tvd_paid_only_access";
const TV_SAFE_DIALOGS = new Set([
  "chart-settings-dialog",
  "indicators-dialog",
  "symbol-search-dialog",
  "change-interval-dialog",
  "legend-settings-dialog",
  "source-properties-dialog",
  "indicator-settings-dialog",
  "drawing-settings-dialog",
  "study-templates-dialog",
  "symbol-info-dialog",
  "compare-dialog",
  "add-symbol-dialog",
  "go-to-date-dialog",
  "save-layout-dialog",
  "load-layout-dialog",
  "alerts-dialog",
  "object-tree-dialog",
  "confirm-dialog",
  "rename-dialog",
]);

const TV_PROMO_NAME_RE = /gopro|go-pro|trial|promo|upgrade|paywall|paid-only|black-friday|cyber-monday|special-offer|upsell|toast-ad/;
const TV_SAFE_NAME_RE = /indicator|change-interval|symbol-search|compare-dialog|chart-settings|legend-settings|source-properties|drawing-settings|study-template|save-layout|load-layout|alerts?-dialog|object-tree|confirm-dialog|rename-dialog|go-to-date|symbol-info|pine-editor|timeframe/i;

function isPortalRoot(el) {
  if (!el || el === document.body || el === document.documentElement) return true;
  if (el.id === "overlap-manager-root" || el.getAttribute("data-name") === "overlap-manager-root") return true;
  if (el.id && /overlap-manager|rootresizer/i.test(el.id)) return true;
  if (el.classList && (el.classList.contains("js-rootresizer__contents") || el.classList.contains("layout__area--center"))) return true;
  return false;
}

function isSafeTvDialogNode(el) {
  if (!el || !el.getAttribute) return false;
  const dn = (el.getAttribute("data-dialog-name") || el.getAttribute("data-name") || "").toLowerCase();
  if (dn) {
    if (TV_PROMO_NAME_RE.test(dn)) return false;
    if (TV_SAFE_DIALOGS.has(dn) || TV_SAFE_NAME_RE.test(dn)) return true;
  }
  if (el.getAttribute("role") === "dialog") {
    const aria = (el.getAttribute("aria-label") || "").toLowerCase();
    if (aria && !TV_PROMO_NAME_RE.test(aria) && /indicator|interval|timeframe|symbol|settings|alert|layout|compare|go to/i.test(aria)) {
      return true;
    }
    if (el.querySelector && el.querySelector('input[data-role="search"], input[placeholder*="Search" i], input[aria-label*="indicator" i], [data-dialog-name="indicators-dialog"], [data-dialog-name="change-interval-dialog"], [data-dialog-name="symbol-search-dialog"]')) {
      return true;
    }
  }
  return false;
}

function isInsideSafeTvDialog(el) {
  let cur = el;
  while (cur && cur !== document.body && cur !== document.documentElement) {
    if (isSafeTvDialogNode(cur)) return true;
    cur = cur.parentElement;
  }
  return false;
}

function syncTvPaywallFlag(enabled) {
  try {
    const ft = window.TradingView && window.TradingView.FeatureToggle;
    if (enabled) {
      localStorage.setItem(`forcefeaturetoggle.${TV_PAYWALL_FLAG}`, "false");
      if (ft && typeof ft.disableFeature === "function") ft.disableFeature(TV_PAYWALL_FLAG);
    } else {
      if (ft && typeof ft.resetFeature === "function") ft.resetFeature(TV_PAYWALL_FLAG);
      else localStorage.removeItem(`forcefeaturetoggle.${TV_PAYWALL_FLAG}`);
    }
  } catch {}
}

function isModalDialogElement(el) {
  if (!el || !el.closest) return false;
  if (el.getAttribute && (el.getAttribute("role") === "dialog" || el.hasAttribute("data-dialog-name"))) return true;
  if (el.closest('[role="dialog"], [data-dialog-name], #overlap-manager-root')) return true;
  return false;
}

function dismissTvDialogCleanly(el) {
  if (!el || isPortalRoot(el) || isInsideSafeTvDialog(el)) return;
  if (el.closest("#tvd-root, [class*='tvd-'], [id^='tvd-']") || (el.id && el.id.startsWith("tvd-"))) return;
  const now = Date.now();
  const last = Number(el.dataset.tvfDismissAt || 0);
  if (now - last < 450) return;
  el.dataset.tvfDismissAt = String(now);
  const tries = Number(el.dataset.tvfDismissTries || 0) + 1;
  el.dataset.tvfDismissTries = String(tries);
  if (tries > 5) return;

  const dialog = el.closest('[role="dialog"], [data-dialog-name]') || el;
  if (isPortalRoot(dialog) || isInsideSafeTvDialog(dialog)) return;
  // Never hide modal dialogs with display:none — that leaves TradingView's React modal manager locked!
  const closeBtn = dialog.querySelector('button[data-name="close"], button[aria-label="Close" i], [data-role="close-button"]');
  if (closeBtn && !isInsideSafeTvDialog(closeBtn) && typeof closeBtn.click === "function") {
    closeBtn.click();
  }
  // Also send synthetic Escape so React DialogManager properly unmounts dialog, backdrop & focus trap
  // (Overlay's own keydown listener ignores untrusted events, so drawings/replay won't be cancelled.)
  try {
    const escOpts = { key: "Escape", code: "Escape", keyCode: 27, which: 27, bubbles: true, cancelable: true };
    dialog.dispatchEvent(new KeyboardEvent("keydown", escOpts));
    document.dispatchEvent(new KeyboardEvent("keydown", escOpts));
    document.dispatchEvent(new KeyboardEvent("keyup", escOpts));
  } catch {}
}

function hideTvAdElement(el) {
  if (!el || isPortalRoot(el) || isInsideSafeTvDialog(el)) return;
  if (el.closest("#tvd-root, [class*='tvd-'], [id^='tvd-']") || (el.id && el.id.startsWith("tvd-"))) return;
  if (el.querySelector && (el.querySelector('[data-dialog-name], [role="dialog"], #overlap-manager-root, .layout__area--center, .chart-container, canvas'))) return;
  if (isModalDialogElement(el)) {
    dismissTvDialogCleanly(el);
    return;
  }
  const closeBtn = el.querySelector('button[data-name="close"], button[aria-label="Close" i], [data-role="close-button"]');
  if (closeBtn && !isInsideSafeTvDialog(closeBtn) && typeof closeBtn.click === "function") closeBtn.click();
  let target = el;
  for (let depth = 0; depth < 6; depth++) {
    const p = target.parentElement;
    if (!p || isPortalRoot(p) || isInsideSafeTvDialog(p) || isModalDialogElement(p)) break;
    if (p.querySelector(".layout__area--center, .chart-container, canvas, [data-dialog-name], [role='dialog']")) break;
    if (p.getAttribute("data-name") && TV_SAFE_NAME_RE.test(p.getAttribute("data-name"))) break;
    const r = p.getBoundingClientRect();
    if (r.width > 720 || r.height > 420) break;
    target = p;
  }
  target.style.setProperty("display", "none", "important");
  el.style.setProperty("display", "none", "important");
}

function dismissTvPopupsAndAds() {
  if (state.config.blockTvAds === false) return;
  syncTvPaywallFlag(true);
  const nodes = document.querySelectorAll('[role="dialog"], [data-dialog-name], [data-name*="dialog" i], [data-role="toast-container"] > *, [class*="toast" i], [class*="promo" i], [class*="banner" i], [class*="adBadge" i], [class*="ad-badge" i]');
  for (const el of nodes) {
    if (isPortalRoot(el) || isInsideSafeTvDialog(el)) continue;
    if (el.closest("#tvd-root, [class*='tvd-'], [id^='tvd-']") || (el.id && el.id.startsWith("tvd-"))) continue;
    const dn = (el.getAttribute("data-dialog-name") || el.getAttribute("data-name") || "").toLowerCase();
    const isPromoAttr = TV_PROMO_NAME_RE.test(dn);
    const hasPromoLink = !!el.querySelector('a[href*="/pricing"], a[href*="/gopro"], a[href*="/black-friday"], a[href*="/cyber-monday"]');
    let isPromoText = false;
    if (!isPromoAttr && !hasPromoLink) {
      const txt = (el.textContent || "").toLowerCase();
      if (txt.length > 0 && txt.length < 1500) {
        isPromoText = /desktop paid-only|paid-only access|30-day free trial|try free for 30 days|upgrade to a paid plan|more indicators per chart|unlock all features|black friday|cyber monday|get 30 days free/.test(txt);
      }
    }
    if (!isPromoAttr && !hasPromoLink && !isPromoText) continue;
    hideTvAdElement(el);
  }
  try {
    const snap = document.evaluate(
      './/text()[normalize-space(.)="AD" or normalize-space(.)="Ad" or normalize-space(.)="ad" or normalize-space(.)="Sponsored"]',
      document.body,
      null,
      XPathResult.UNORDERED_NODE_SNAPSHOT_TYPE,
      null
    );
    for (let i = 0; i < snap.snapshotLength; i++) {
      let cur = snap.snapshotItem(i).parentElement;
      if (!cur || isInsideSafeTvDialog(cur)) continue;
      let card = null;
      for (let depth = 0; cur && depth < 10; depth++) {
        if (isPortalRoot(cur) || cur.id === "tvd-root" || isInsideSafeTvDialog(cur)) break;
        const r = cur.getBoundingClientRect();
        if (r.width >= 160 && r.width <= 680 && r.height >= 50 && r.height <= 360 && cur.querySelector("button, a[href]")) {
          card = cur;
        }
        cur = cur.parentElement;
      }
      if (card) hideTvAdElement(card);
    }
  } catch {}
}

function applyTvAdBlocker() {
  const enabled = state.config.blockTvAds !== false;
  syncTvPaywallFlag(enabled);
  const existing = document.getElementById(TV_AD_STYLE_ID);
  if (!enabled) {
    if (existing) existing.remove();
    return;
  }
  if (!existing && (document.head || document.documentElement)) {
    const st = document.createElement("style");
    st.id = TV_AD_STYLE_ID;
    st.textContent = [
      '[data-name="toast-ad"]',
      '[class*="toast-ad" i]',
      '[class*="promoBanner" i]',
      '[class*="promo-banner" i]',
      '[class*="adBanner" i]',
      '[class*="ad-banner" i]',
      '[class*="upgradeBanner" i]',
      '[class*="upgrade-banner" i]',
      '[class*="trialBanner" i]',
      '[class*="trial-banner" i]',
      'iframe[src*="doubleclick"]',
      'iframe[src*="googlesyndication"]',
    ].join(",") + "{display:none!important;}";
    (document.head || document.documentElement).appendChild(st);
  }
  dismissTvPopupsAndAds();
}

loadDb();
try { syncTvPresets(); } catch {}
try { if (typeof syncTvFavorites === "function" && syncTvFavorites() && typeof refreshFavBar === "function") refreshFavBar(); } catch {}
try { applyTvAdBlocker(); } catch {}
let legacyMigrated = migrateLegacyShapes();
state.ticker = detectTicker();
refreshStatus();

if (typeof MutationObserver !== "undefined" && document.body) {
  let adCheckQueued = false;
  const adObs = new MutationObserver(() => {
    if (state.config.blockTvAds === false || adCheckQueued) return;
    adCheckQueued = true;
    setTimeout(() => {
      adCheckQueued = false;
      dismissTvPopupsAndAds();
    }, 150);
  });
  adObs.observe(document.body, { childList: true, subtree: true });
}


let autoScaleTimer = null;
let autoScaleTurnOffTimer = null;

function cancelAutoScaleTimers() {
  if (autoScaleTimer) {
    clearTimeout(autoScaleTimer);
    autoScaleTimer = null;
  }
  if (autoScaleTurnOffTimer) {
    clearTimeout(autoScaleTurnOffTimer);
    autoScaleTurnOffTimer = null;
  }
}

function findTvAutoScaleButton() {
  const exactSelectors = [
    'button[data-name="auto"]',
    'button[aria-label*="fits data to screen" i]',
    'button[data-tooltip*="fits data to screen" i]',
    'button[title*="fits data to screen" i]',
    'button[aria-label*="auto scale" i]',
    'button[data-tooltip*="auto scale" i]',
    'button[aria-label*="tự động" i][aria-label*="màn hình" i]',
  ];
  for (const sel of exactSelectors) {
    const el = document.querySelector(sel);
    if (el && !isUiTarget(el)) return el;
  }
  const btns = document.querySelectorAll('button, [role="button"]');
  for (const b of btns) {
    if (isUiTarget(b)) continue;
    const text = (b.textContent || "").trim().toLowerCase();
    const label = [
      b.getAttribute("aria-label"),
      b.getAttribute("data-tooltip"),
      b.getAttribute("title"),
      b.getAttribute("data-name"),
    ].filter(Boolean).join(" ").toLowerCase();
    if (
      label.includes("fits data to screen") ||
      label.includes("auto scale") ||
      (text === "auto" && (label.includes("auto") || label.includes("scale") || label.includes("tự động")))
    ) {
      return b;
    }
  }
  return null;
}

function getTvPriceScale(tv) {
  try {
    if (tv && tv.ps) return tv.ps;
  } catch {}
  try {
    const panes = tv && tv.c && typeof tv.c.getPanes === "function" ? tv.c.getPanes() : null;
    if (panes && panes[0] && typeof panes[0].getMainSourcePriceScale === "function") {
      return panes[0].getMainSourcePriceScale();
    }
  } catch {}
  return null;
}

function getTvAutoScaleState(tv) {
  const ps = getTvPriceScale(tv);
  if (ps) {
    try {
      if (typeof ps.isAutoScale === "function") {
        const v = ps.isAutoScale();
        if (typeof v === "boolean") return v;
      }
    } catch {}
    try {
      const autoProp = ps.properties && ps.properties().childs && ps.properties().childs().autoScale;
      if (autoProp && typeof autoProp.value === "function") {
        const v = autoProp.value();
        if (typeof v === "boolean") return v;
      }
    } catch {}
    try {
      if (typeof ps.mode === "function") {
        const m = ps.mode();
        if (m && typeof m.autoScale === "boolean") return m.autoScale;
      }
    } catch {}
  }
  const btn = findTvAutoScaleButton();
  if (btn) {
    const ariaPressed = btn.getAttribute("aria-pressed");
    if (ariaPressed === "true") return true;
    if (ariaPressed === "false") return false;
    const dataVal = btn.getAttribute("data-value");
    if (dataVal === "true") return true;
    if (dataVal === "false") return false;
    const cls = String(btn.className || "");
    if (/\b(isActive|active|isChecked|checked)\b/i.test(cls) || /isActive-|active-|checked-/.test(cls)) return true;
    return false;
  }
  return null;
}

function setTvAutoScaleState(tv, enabled) {
  const desired = !!enabled;
  const ps = getTvPriceScale(tv);
  let applied = false;
  if (ps) {
    try {
      if (typeof ps.setAutoScale === "function") {
        ps.setAutoScale(desired);
        applied = true;
      }
    } catch {}
    if (!applied) {
      try {
        const autoProp = ps.properties && ps.properties().childs && ps.properties().childs().autoScale;
        if (autoProp && typeof autoProp.setValue === "function") {
          autoProp.setValue(desired);
          applied = true;
        }
      } catch {}
    }
    if (applied) {
      try {
        if (tv && tv.model && typeof tv.model.updateSource === "function" && tv.series) {
          tv.model.updateSource(tv.series);
        }
        if (tv && tv.model && typeof tv.model.lightUpdate === "function") {
          tv.model.lightUpdate();
        }
      } catch {}
    }
  }
  if (!applied) {
    const btn = findTvAutoScaleButton();
    if (btn) {
      const cur = getTvAutoScaleState(tv);
      if (cur !== desired && typeof btn.click === "function") {
        btn.click();
        applied = true;
      } else if (cur === desired) {
        applied = true;
      }
    }
  }
  return applied;
}

function scheduleAutoFitThenDisable(reason, delayMs = 350, attempt = 0) {
  if (state.config.autoFitThenDisable === false) return;
  cancelAutoScaleTimers();
  autoScaleTimer = setTimeout(() => {
    autoScaleTimer = null;
    if (state.config.autoFitThenDisable === false) return;
    const tv = tvChart();
    const isOn = getTvAutoScaleState(tv);
    if (isOn === null) {
      if (attempt < 8) {
        scheduleAutoFitThenDisable(reason, 350, attempt + 1);
      }
      return;
    }
    if (isOn) {
      setTvAutoScaleState(tv, false);
      nllLog(`Auto scale (${reason}): was ON -> turned OFF`);
    } else {
      setTvAutoScaleState(tv, true);
      nllLog(`Auto scale (${reason}): was OFF -> turned ON (fit to screen)`);
      // Turn off quickly right after the next render pass (~35-45ms) so immediate clicks never lag
      let turnedOff = false;
      const finishOff = () => {
        if (turnedOff) return;
        turnedOff = true;
        if (autoScaleTurnOffTimer) {
          clearTimeout(autoScaleTurnOffTimer);
          autoScaleTurnOffTimer = null;
        }
        if (state.config.autoFitThenDisable === false) return;
        const curTv = tvChart();
        setTvAutoScaleState(curTv, false);
        nllLog(`Auto scale (${reason}): turned OFF after fit`);
      };
      autoScaleTurnOffTimer = setTimeout(finishOff, 60);
      requestAnimationFrame(() => requestAnimationFrame(finishOff));
    }
  }, delayMs);
}


// --- Unlimited Local Price Alerts (Watchlist Multi-Symbol + Native Topmost Popup) ---
const ALERTS_STORAGE_KEY = "tv_draw_alerts_v1";
let tvfAlerts = [];
const tvfLastPrices = {};
let lastTickerChangeAt = Date.now();
let lastWatchlistPrices = {};
let lastWatchlistSymbols = [];

function normalizeAlertSym(sym) {
  return String(sym || "").trim().toUpperCase();
}

function shortAlertSym(sym) {
  const n = normalizeAlertSym(sym);
  const idx = n.lastIndexOf(":");
  return idx >= 0 ? n.slice(idx + 1) : n;
}

function symbolsMatch(a, b) {
  const na = normalizeAlertSym(a);
  const nb = normalizeAlertSym(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  return shortAlertSym(na) === shortAlertSym(nb);
}

function parseWatchlistNumber(raw) {
  if (typeof raw !== "string") return null;
  let s = raw.replace(/\u2212/g, "-").replace(/[\u00A0\s']/g, "").trim();
  if (!s || s.includes("%")) return null;
  // Remove leading/trailing currency symbols
  s = s.replace(/^[^0-9+\-.]+|[^0-9.]+$/g, "");
  if (!s || !/^\d[\d.,]*$/.test(s)) return null;
  // Handle commas as thousands separator (e.g. 27,490.2 or 45,264.20)
  if (s.includes(",") && s.includes(".")) {
    if (s.lastIndexOf(",") < s.lastIndexOf(".")) {
      s = s.replace(/,/g, "");
    } else {
      s = s.replace(/\./g, "").replace(",", ".");
    }
  } else if (s.includes(",")) {
    const parts = s.split(",");
    if (parts[parts.length - 1].length === 3 && parts.length > 1) {
      s = s.replace(/,/g, "");
    } else {
      s = s.replace(",", ".");
    }
  }
  const n = parseFloat(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function readWatchlistPrices() {
  const prices = {};
  const syms = [];
  const seenShort = new Set();

  function record(symRaw, priceVal) {
    const full = normalizeAlertSym(symRaw);
    if (!full || !Number.isFinite(priceVal) || priceVal <= 0) return;
    const sh = shortAlertSym(full);
    prices[full] = priceVal;
    if (prices[sh] === undefined) prices[sh] = priceVal;
    if (!seenShort.has(sh)) {
      seenShort.add(sh);
      syms.push(full);
    }
  }

  try {
    const rows = document.querySelectorAll('[data-symbol-full], [data-symbol-short]');
    for (const row of rows) {
      if (row.closest("#tvd-root, #tvd-alerts-panel, #tvd-alert-toast-wrap")) continue;
      // Only read from watchlist/widgetbar containers to avoid matching chart header or unrelated pills
      const inWatchlist = row.closest(
        '[data-name="watchlist-widget"], .widgetbar-pages, .widgetbar-widget, [class*="watchlist" i], [data-name="list-container"], [data-role="list"]'
      );
      if (!inWatchlist) continue;
      const sym = row.getAttribute("data-symbol-full") || row.getAttribute("data-symbol-short") || "";
      if (!sym) continue;

      let price = null;
      // Primary: explicit TradingView "last" column
      const lastCell = row.querySelector('[class*="last-" i], [data-field="last"], span[class*="last" i]');
      if (lastCell) {
        price = parseWatchlistNumber(lastCell.textContent || "");
      }
      // Fallback: inspect cells/spans inside row skipping symbol name and change/% cells
      if (price == null) {
        const candidates = row.querySelectorAll('span, div');
        for (const c of candidates) {
          if (c.children.length > 0) continue;
          const cls = String(c.className || "").toLowerCase();
          if (cls.includes("symbol") || cls.includes("change") || cls.includes("percent") || cls.includes("logo") || cls.includes("desc")) continue;
          const txt = (c.textContent || "").trim();
          if (!txt || txt.includes("%") || /^[+-]/.test(txt)) continue;
          const n = parseWatchlistNumber(txt);
          if (n != null) {
            price = n;
            break;
          }
        }
      }
      if (price != null) record(sym, price);
    }
  } catch {}

  lastWatchlistPrices = prices;
  lastWatchlistSymbols = syms;
  return prices;
}

function getWatchlistPriceFor(sym, wlMap) {
  const map = wlMap || lastWatchlistPrices;
  const full = normalizeAlertSym(sym);
  if (!full) return null;
  if (Number.isFinite(map[full])) return map[full];
  const sh = shortAlertSym(full);
  if (Number.isFinite(map[sh])) return map[sh];
  return null;
}

function loadAlerts() {
  try {
    const disk = Array.isArray(window.__TVF_ALERTS_SEED__) ? window.__TVF_ALERTS_SEED__ : null;
    const local = JSON.parse(localStorage.getItem(ALERTS_STORAGE_KEY) || "null");
    if (disk && disk.length) tvfAlerts = disk;
    else if (Array.isArray(local)) tvfAlerts = local;
    else tvfAlerts = [];
  } catch {
    tvfAlerts = [];
  }
}

function saveAlerts() {
  const payload = JSON.stringify(tvfAlerts);
  try { localStorage.setItem(ALERTS_STORAGE_KEY, payload); } catch {}
  try {
    if (typeof window.tvfAlertsSaveBridge === "function") window.tvfAlertsSaveBridge(payload);
  } catch {}
  refreshAlertBadge();
  renderAlertsPanelList();
}

function getCurrentLivePrice(tv) {
  const curTv = tv || tvChart();
  if (!curTv || !curTv.series || typeof curTv.series.bars !== "function") return null;
  try {
    const bars = curTv.series.bars();
    const lastIdx = typeof bars.lastIndex === "function" ? bars.lastIndex() : null;
    if (lastIdx == null) return null;
    const b = bars.valueAt(lastIdx);
    if (!b) return null;
    const close = Number(b[4]);
    return Number.isFinite(close) ? close : null;
  } catch {
    return null;
  }
}

function getBestPriceForSymbol(sym, wlMap, tv, allowChartFallback) {
  const wl = getWatchlistPriceFor(sym, wlMap);
  if (wl != null) return { price: wl, source: "watchlist" };
  if (allowChartFallback && symbolsMatch(sym, state.ticker)) {
    const cp = getCurrentLivePrice(tv);
    if (cp != null) return { price: cp, source: "chart" };
  }
  return { price: null, source: "" };
}

function formatAlertPrice(p) {
  if (!Number.isFinite(p)) return String(p);
  const abs = Math.abs(p);
  if (abs >= 1000) return p.toFixed(2);
  if (abs >= 1) return p.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
  return p.toFixed(6).replace(/0+$/, "").replace(/\.$/, "");
}

function showInAppAlertToast(title, message) {
  let wrap = document.getElementById("tvd-alert-toast-wrap");
  if (!wrap) {
    wrap = document.createElement("div");
    wrap.id = "tvd-alert-toast-wrap";
    wrap.style.cssText = "position:fixed;top:16px;right:16px;z-index:2147483647;display:flex;flex-direction:column;gap:8px;max-width:320px;font-family:" + UI_FONT_STACK + ";";
    document.body.appendChild(wrap);
  }
  const card = document.createElement("div");
  card.style.cssText = "background:#1e222d;border:1px solid #ff9800;border-left:4px solid #ff9800;color:#d1d4dc;padding:10px 12px;border-radius:6px;box-shadow:0 8px 24px rgba(0,0,0,0.45);font-size:12px;line-height:1.4;cursor:pointer;";
  card.innerHTML = `<div style="font-weight:700;color:#ff9800;margin-bottom:2px;"></div><div style="color:#e0e3eb;"></div>`;
  card.children[0].textContent = title;
  card.children[1].textContent = message;
  card.onclick = () => card.remove();
  wrap.appendChild(card);
  setTimeout(() => { try { card.remove(); } catch {} }, 12000);
}

function triggerDesktopAlert(title, message) {
  showInAppAlertToast(title, message);
  try {
    if (typeof window.tvfNotifyBridge === "function") {
      window.tvfNotifyBridge(JSON.stringify({ title, message }));
      return;
    }
  } catch {}
  try {
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      new Notification(title, { body: message });
    }
  } catch {}
}

function checkAlertsTick() {
  const wlMap = readWatchlistPrices();
  const tv = tvChart();
  const chartSettled = Date.now() - lastTickerChangeAt >= 1200;

  // Update panel live price display
  const panel = document.getElementById("tvd-alerts-panel");
  if (panel && panel.style.display !== "none") {
    const symInp = panel.querySelector("#tvd-alert-sym-inp");
    const targetSym = (symInp && symInp.value.trim()) || state.ticker;
    const info = getBestPriceForSymbol(targetSym, wlMap, tv, chartSettled);
    const liveEl = panel.querySelector("#tvd-alert-live-price");
    const srcEl = panel.querySelector("#tvd-alert-price-src");
    if (liveEl) liveEl.textContent = info.price != null ? formatAlertPrice(info.price) : "--";
    if (srcEl) {
      srcEl.textContent = info.source === "watchlist" ? "Watchlist" : info.source === "chart" ? "Biểu đồ" : "Chưa có giá";
      srcEl.style.color = info.source === "watchlist" ? "#26a69a" : "#8a8f9b";
    }
  }

  let changed = false;
  const checkedTickPrice = {};

  for (const al of tvfAlerts) {
    if (!al.active || !al.symbol) continue;
    const key = normalizeAlertSym(al.symbol);
    let info = checkedTickPrice[key];
    if (!info) {
      info = getBestPriceForSymbol(al.symbol, wlMap, tv, chartSettled);
      checkedTickPrice[key] = info;
    }
    const curPrice = info.price;
    if (curPrice == null || !Number.isFinite(curPrice)) continue;

    const prevPrice = tvfLastPrices[key];
    const target = Number(al.price);
    if (!Number.isFinite(target)) continue;

    const eps = Math.max(Math.abs(curPrice) * 1e-6, 1e-8);
    let hit = false;
    const cond = al.condition || "touch";
    if (cond === "above") {
      hit = curPrice >= target - eps;
    } else if (cond === "below") {
      hit = curPrice <= target + eps;
    } else {
      if (Math.abs(curPrice - target) <= eps) {
        hit = true;
      } else if (prevPrice != null) {
        hit = (prevPrice < target && curPrice >= target) || (prevPrice > target && curPrice <= target);
      }
    }

    if (hit) {
      if (al.triggered && al.repeat) continue;
      al.triggered = true;
      al.triggeredAt = Date.now();
      if (!al.repeat) al.active = false;
      changed = true;
      const condLabel = cond === "above" ? "cắt lên >=" : cond === "below" ? "cắt xuống <=" : "chạm mốc";
      const noteTxt = al.note ? `\nGhi chú: ${al.note}` : "";
      const srcLabel = info.source === "watchlist" ? "Watchlist" : "Biểu đồ";
      const title = `🔔 Cảnh báo giá: ${shortAlertSym(al.symbol)}`;
      const msg = `${al.symbol} đã ${condLabel} ${formatAlertPrice(target)}\nGiá hiện tại (${srcLabel}): ${formatAlertPrice(curPrice)}${noteTxt}`;
      triggerDesktopAlert(title, msg);
      nllLog(`Alert triggered (${srcLabel}): ${al.symbol} ${cond} ${target} (cur=${curPrice})`);
    } else if (al.repeat && al.triggered) {
      const dist = Math.abs(curPrice - target);
      if (dist > Math.max(Math.abs(target) * 0.0005, eps * 5)) {
        al.triggered = false;
        changed = true;
      }
    }
  }

  for (const [k, info] of Object.entries(checkedTickPrice)) {
    if (info.price != null) tvfLastPrices[k] = info.price;
  }

  if (changed) saveAlerts();
}

function drawAlertLines() {
  if (!frameTv || !tvfAlerts.length) return;
  const active = tvfAlerts.filter((a) => a.active && symbolsMatch(a.symbol, state.ticker));
  if (!active.length) return;
  ctx.save();
  ctx.font = `600 10px ${UI_FONT_STACK}`;
  for (const al of active) {
    const y = frameTv.ps.priceToCoordinate(Number(al.price), frameTv.fv);
    if (!Number.isFinite(y) || y < -10 || y > chartRect.height + 10) continue;
    const py = Math.round(y) + 0.5;
    ctx.beginPath();
    ctx.setLineDash([4, 4]);
    ctx.moveTo(0, py);
    ctx.lineTo(chartRect.width, py);
    ctx.strokeStyle = "rgba(255, 152, 0, 0.72)";
    ctx.lineWidth = 1;
    ctx.stroke();

    const lbl = `🔔 ${formatAlertPrice(Number(al.price))}${al.note ? " · " + al.note : ""}`;
    const tw = ctx.measureText(lbl).width + 10;
    const lx = Math.max(4, chartRect.width - tw - 6);
    const ly = py - 9;
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(30, 34, 45, 0.9)";
    ctx.strokeStyle = "rgba(255, 152, 0, 0.85)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(lx, ly, tw, 17, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffb74d";
    ctx.fillText(lbl, lx + 5, ly + 12);
  }
  ctx.restore();
}

function refreshAlertBadge() {
  const badge = document.getElementById("tvd-alert-badge");
  if (!badge) return;
  const count = tvfAlerts.filter((a) => a.active).length;
  badge.textContent = String(count);
  badge.style.display = count > 0 ? "inline" : "none";
}

function populateWatchlistDatalist(panel) {
  const dl = panel.querySelector("#tvd-alert-sym-list");
  if (!dl) return;
  const opts = [];
  const seen = new Set();
  const add = (s) => {
    const n = normalizeAlertSym(s);
    if (!n || seen.has(n)) return;
    seen.add(n);
    opts.push(n);
  };
  add(state.ticker);
  for (const s of lastWatchlistSymbols) add(s);
  dl.innerHTML = opts.map((s) => `<option value="${s}">${shortAlertSym(s)}</option>`).join("");
}

function ensureAlertsPanel() {
  let panel = document.getElementById("tvd-alerts-panel");
  if (panel) return panel;
  panel = document.createElement("div");
  panel.id = "tvd-alerts-panel";
  panel.style.cssText = [
    "display:none",
    "position:fixed",
    "top:96px",
    "right:64px",
    "width:335px",
    "max-height:72vh",
    "background:#1e222d",
    "border:1px solid #363a45",
    "border-radius:8px",
    "box-shadow:0 12px 32px rgba(0,0,0,0.55)",
    "color:#d1d4dc",
    "z-index:2147483645",
    "flex-direction:column",
    "overflow:hidden",
    `font-family:${UI_FONT_STACK}`,
    "font-size:12px",
  ].join(";");

  panel.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-bottom:1px solid #2a2e39;background:#181b25;">
      <div style="font-weight:700;font-size:13px;color:#e0e3eb;">🔔 Cảnh báo giá (Watchlist)</div>
      <button id="tvd-alert-close" type="button" style="background:none;border:none;color:#8a8f9b;cursor:pointer;font-size:16px;line-height:1;padding:0 4px;">×</button>
    </div>
    <div style="padding:10px 12px;border-bottom:1px solid #2a2e39;display:flex;flex-direction:column;gap:8px;">
      <div style="display:flex;gap:6px;align-items:center;">
        <input id="tvd-alert-sym-inp" list="tvd-alert-sym-list" type="text" placeholder="Mã (VD: NAS100, BTCUSDT)" style="flex:1;background:#131722;border:1px solid #363a45;border-radius:5px;color:#e0e3eb;padding:5px 8px;font-size:11px;outline:none;" />
        <datalist id="tvd-alert-sym-list"></datalist>
        <div style="text-align:right;min-width:88px;">
          <div id="tvd-alert-live-price" style="font-weight:700;color:#ff9800;font-size:12px;">--</div>
          <div id="tvd-alert-price-src" style="font-size:9px;color:#8a8f9b;">--</div>
        </div>
      </div>
      <div style="display:flex;gap:6px;">
        <input id="tvd-alert-price-inp" type="number" step="any" placeholder="Nhập mức giá..." style="flex:1;background:#131722;border:1px solid #363a45;border-radius:5px;color:#e0e3eb;padding:6px 8px;font-size:12px;outline:none;" />
        <select id="tvd-alert-cond-sel" style="background:#131722;border:1px solid #363a45;border-radius:5px;color:#e0e3eb;padding:6px 6px;font-size:11px;outline:none;">
          <option value="touch">Chạm mốc</option>
          <option value="above">Cắt lên (&gt;=)</option>
          <option value="below">Cắt xuống (&lt;=)</option>
        </select>
      </div>
      <input id="tvd-alert-note-inp" type="text" placeholder="Ghi chú (VD: MSS D, Buy limit...)" style="background:#131722;border:1px solid #363a45;border-radius:5px;color:#e0e3eb;padding:6px 8px;font-size:12px;outline:none;" />
      <div style="display:flex;align-items:center;justify-content:space-between;">
        <label style="display:flex;align-items:center;gap:5px;font-size:11px;color:#b2b5be;cursor:pointer;">
          <input id="tvd-alert-repeat-chk" type="checkbox" /> Lặp lại khi rời mốc
        </label>
        <div style="display:flex;gap:6px;">
          <button id="tvd-alert-test-btn" type="button" style="background:#2a2e39;border:1px solid #363a45;border-radius:5px;color:#d1d4dc;padding:5px 8px;font-size:11px;cursor:pointer;">Test popup</button>
          <button id="tvd-alert-add-btn" type="button" style="background:#ff9800;border:none;border-radius:5px;color:#131722;font-weight:700;padding:5px 10px;font-size:11px;cursor:pointer;">+ Thêm</button>
        </div>
      </div>
    </div>
    <div id="tvd-alert-list" style="overflow-y:auto;padding:8px 10px;display:flex;flex-direction:column;gap:6px;max-height:280px;"></div>
    <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 12px;border-top:1px solid #2a2e39;background:#181b25;font-size:11px;color:#8a8f9b;">
      <span id="tvd-alert-total">0 cảnh báo</span>
      <button id="tvd-alert-clear-trig" type="button" style="background:none;border:none;color:#ef5350;cursor:pointer;font-size:11px;padding:0;">Xóa cái đã báo</button>
    </div>
  `;
  document.body.appendChild(panel);

  const symInp = panel.querySelector("#tvd-alert-sym-inp");
  symInp.onchange = () => {
    const info = getBestPriceForSymbol(symInp.value, lastWatchlistPrices, tvChart(), Date.now() - lastTickerChangeAt >= 1200);
    if (info.price != null) {
      panel.querySelector("#tvd-alert-price-inp").value = formatAlertPrice(info.price);
    }
  };

  panel.querySelector("#tvd-alert-close").onclick = () => {
    panel.style.display = "none";
  };
  panel.querySelector("#tvd-alert-test-btn").onclick = () => {
    const sym = (symInp.value || state.ticker || "DEMO").trim();
    triggerDesktopAlert(`🔔 Test cảnh báo: ${shortAlertSym(sym)}`, `Popup đang hoạt động tốt!\nBạn sẽ thấy thông báo này ngay cả khi thu nhỏ TradingView.`);
  };
  panel.querySelector("#tvd-alert-add-btn").onclick = () => {
    const targetSym = normalizeAlertSym(symInp.value || state.ticker || detectTicker() || "DEFAULT");
    const priceVal = parseFloat(panel.querySelector("#tvd-alert-price-inp").value);
    if (!Number.isFinite(priceVal)) {
      panel.querySelector("#tvd-alert-price-inp").focus();
      return;
    }
    const cond = panel.querySelector("#tvd-alert-cond-sel").value || "touch";
    const note = (panel.querySelector("#tvd-alert-note-inp").value || "").trim();
    const repeat = !!panel.querySelector("#tvd-alert-repeat-chk").checked;
    tvfAlerts.unshift({
      id: `al_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      symbol: targetSym,
      price: priceVal,
      condition: cond,
      note,
      active: true,
      repeat,
      triggered: false,
      createdAt: Date.now(),
      triggeredAt: null,
    });
    panel.querySelector("#tvd-alert-note-inp").value = "";
    saveAlerts();
  };
  panel.querySelector("#tvd-alert-clear-trig").onclick = () => {
    tvfAlerts = tvfAlerts.filter((a) => !a.triggered || a.active);
    saveAlerts();
  };

  return panel;
}

function renderAlertsPanelList() {
  const panel = document.getElementById("tvd-alerts-panel");
  if (!panel) return;
  const totalEl = panel.querySelector("#tvd-alert-total");
  const activeAll = tvfAlerts.filter((a) => a.active).length;
  if (totalEl) totalEl.textContent = `${activeAll} đang bật / ${tvfAlerts.length} tổng`;

  const list = panel.querySelector("#tvd-alert-list");
  if (!list) return;
  list.innerHTML = "";
  if (!tvfAlerts.length) {
    list.innerHTML = `<div style="color:#787b86;text-align:center;padding:16px 0;">Chưa có cảnh báo nào</div>`;
    return;
  }
  const sorted = tvfAlerts.slice().sort((a, b) => {
    const aCur = symbolsMatch(a.symbol, state.ticker) ? 1 : 0;
    const bCur = symbolsMatch(b.symbol, state.ticker) ? 1 : 0;
    if (aCur !== bCur) return bCur - aCur;
    if (a.active !== b.active) return a.active ? -1 : 1;
    return (b.createdAt || 0) - (a.createdAt || 0);
  });
  for (const al of sorted) {
    const row = document.createElement("div");
    const isCur = symbolsMatch(al.symbol, state.ticker);
    const wlPrice = getWatchlistPriceFor(al.symbol, lastWatchlistPrices);
    row.style.cssText = `display:flex;align-items:center;justify-content:space-between;gap:6px;padding:7px 8px;border-radius:6px;background:${isCur ? "#252936" : "#181b25"};border:1px solid ${al.active ? (isCur ? "#ff980066" : "#363a45") : "#2a2e39"};opacity:${al.active ? "1" : "0.6"};`;
    const condTxt = al.condition === "above" ? ">=" : al.condition === "below" ? "<=" : "≈";
    const statusTxt = al.active ? (wlPrice != null ? `Watchlist: ${formatAlertPrice(wlPrice)}` : (isCur ? "Đang theo dõi (biểu đồ)" : "Thêm vào Watchlist")) : (al.triggered ? "Đã báo" : "Đang tắt");
    const info = document.createElement("div");
    info.style.cssText = "min-width:0;flex:1;";
    info.innerHTML = `<div style="font-weight:600;color:${al.active ? "#e0e3eb" : "#8a8f9b"};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${shortAlertSym(al.symbol)} ${condTxt} ${formatAlertPrice(Number(al.price))}${al.repeat ? " ↻" : ""}</div><div style="font-size:10px;color:${al.active ? (wlPrice != null ? "#26a69a" : "#ff9800") : "#787b86"};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${al.note ? al.note + " · " : ""}${statusTxt}</div>`;
    const actions = document.createElement("div");
    actions.style.cssText = "display:flex;gap:4px;flex-shrink:0;";
    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.textContent = al.active ? "Tắt" : "Bật";
    toggleBtn.style.cssText = "background:#2a2e39;border:1px solid #363a45;border-radius:4px;color:#d1d4dc;font-size:10px;padding:2px 6px;cursor:pointer;";
    toggleBtn.onclick = () => {
      al.active = !al.active;
      if (al.active) al.triggered = false;
      saveAlerts();
    };
    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.textContent = "×";
    delBtn.style.cssText = "background:#2a2e39;border:1px solid #363a45;border-radius:4px;color:#ef5350;font-size:12px;padding:1px 6px;cursor:pointer;line-height:1.1;";
    delBtn.onclick = () => {
      tvfAlerts = tvfAlerts.filter((x) => x.id !== al.id);
      saveAlerts();
    };
    actions.appendChild(toggleBtn);
    actions.appendChild(delBtn);
    row.appendChild(info);
    row.appendChild(actions);
    list.appendChild(row);
  }
}

function toggleAlertsPanel() {
  readWatchlistPrices();
  const panel = ensureAlertsPanel();
  const show = panel.style.display === "none";
  panel.style.display = show ? "flex" : "none";
  if (show) {
    populateWatchlistDatalist(panel);
    const symInp = panel.querySelector("#tvd-alert-sym-inp");
    if (symInp) symInp.value = state.ticker || "";
    const info = getBestPriceForSymbol(state.ticker, lastWatchlistPrices, tvChart(), Date.now() - lastTickerChangeAt >= 1200);
    const inp = panel.querySelector("#tvd-alert-price-inp");
    if (inp && info.price != null) inp.value = formatAlertPrice(info.price);
    const liveEl = panel.querySelector("#tvd-alert-live-price");
    if (liveEl) liveEl.textContent = info.price != null ? formatAlertPrice(info.price) : "--";
    renderAlertsPanelList();
  }
}

loadAlerts();
refreshAlertBadge();
setInterval(() => {
  if (!legacyMigrated) legacyMigrated = migrateLegacyShapes();
  dismissTvPopupsAndAds();
  const t = detectTicker();
  if (t !== state.ticker) {
    state.ticker = t;
    lastTickerChangeAt = Date.now();
    state.selectedId = null;
    refreshStatus();
    refreshPropBar();
    refreshAlertBadge();
    renderAlertsPanelList();
    scheduleAutoFitThenDisable("ticker", 400);
  }
  checkAlertsTick();
}, 400);

function getChartBgColor(tv) {
  try {
    const bg = tv.model.properties().childs().paneProperties.childs().background.value();
    if (bg && typeof bg === "string") return bg;
  } catch {}
  const el = document.querySelector(".layout__area--center") || document.body;
  const c = getComputedStyle(el).backgroundColor;
  return c && c !== "rgba(0, 0, 0, 0)" && c !== "transparent" ? c : "#131722";
}

function drawReplayMask() {
  if (!state.replay || !state.replay.active || !frameTv) return;
  const targetIdx = state.replay.picking
    ? state.replay.hoverIdx
    : (state.replay.cutTime != null ? timeToBarIndex(frameTv, state.replay.cutTime) : null);
  if (targetIdx == null) return;
  const barX = frameTv.ts.indexToCoordinate(targetIdx);
  if (!Number.isFinite(barX)) return;
  const spacing = frameTv.ts.barSpacing();
  const cutX = barX + spacing * 0.5;
  ctx.save();
  if (state.replay.picking && cutX < chartRect.width) {
    const maskX = Math.max(0, cutX);
    ctx.fillStyle = "rgba(41, 98, 255, 0.08)";
    ctx.fillRect(maskX, 0, chartRect.width - maskX, chartRect.height);
  } else if (!state.replay.picking && state.replay.hideIndicators !== false && cutX < chartRect.width) {
    const maskX = Math.max(0, cutX);
    ctx.fillStyle = getChartBgColor(frameTv);
    ctx.fillRect(maskX, 0, chartRect.width - maskX, chartRect.height);
  } else if (!state.replay.picking) {
    const bars = frameTv.series.bars();
    const bg = getChartBgColor(frameTv);
    const firstVis = Math.max(targetIdx + 1, Math.floor(frameTv.ts.coordinateToFloatIndex(0)) - 1);
    const lastVis = Math.min(bars.lastIndex(), Math.ceil(frameTv.ts.coordinateToFloatIndex(chartRect.width)) + 1);
    const halfW = spacing * 0.55;
    ctx.fillStyle = bg;
    for (let idx = firstVis; idx <= lastVis; idx++) {
      const bar = bars.valueAt(idx);
      if (!bar) continue;
      const bx = frameTv.ts.indexToCoordinate(idx);
      if (!Number.isFinite(bx)) continue;
      const ys = [bar[1], bar[2], bar[3], bar[4]]
        .map((p) => frameTv.ps.priceToCoordinate(p, frameTv.fv))
        .filter((y) => Number.isFinite(y));
      if (!ys.length) continue;
      const yTop = Math.max(0, Math.min(...ys) - 2);
      const yBot = Math.min(chartRect.height, Math.max(...ys) + 2);
      if (yBot > yTop) {
        ctx.fillRect(bx - halfW, yTop, halfW * 2 + 1, yBot - yTop);
      }
    }
  }
  if (cutX >= 0 && cutX <= chartRect.width) {
    ctx.beginPath();
    ctx.setLineDash([5, 4]);
    ctx.moveTo(cutX, 0);
    ctx.lineTo(cutX, chartRect.height);
    ctx.strokeStyle = state.replay.picking ? "#2962ff" : "rgba(41, 98, 255, 0.55)";
    ctx.lineWidth = state.replay.picking ? 1.5 : 1;
    ctx.stroke();
  }
  if (!state.replay.picking) {
    const bar = frameTv.series.bars().valueAt(targetIdx);
    if (bar && Number.isFinite(bar[4])) {
      const py = frameTv.ps.priceToCoordinate(bar[4], frameTv.fv);
      if (Number.isFinite(py)) {
        const lineStart = Math.max(0, cutX);
        if (lineStart < chartRect.width) {
          ctx.beginPath();
          ctx.setLineDash([2, 3]);
          ctx.moveTo(lineStart, py);
          ctx.lineTo(chartRect.width, py);
          ctx.strokeStyle = "rgba(41, 98, 255, 0.45)";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        if (typeof drawAxisPriceTag === "function") drawAxisPriceTag(py, bar[4], "#2962ff");
      }
    }
  }
  ctx.restore();
}

let wasOverlayCleared = false;
let lastFrameResolution = "";

function frame() {
  if (!state.visible || state.drawingsHidden) {
    if (!wasOverlayCleared) {
      ctx.clearRect(0, 0, chartRect.width, chartRect.height);
      if (axisRect.width > 0) axisCtx.clearRect(0, 0, axisRect.width, axisRect.height);
      wasOverlayCleared = true;
    }
    requestAnimationFrame(frame);
    return;
  }
  wasOverlayCleared = false;
  frameTv = tvChart();
  if (frameTv) {
    let curRes = "";
    try { curRes = String(frameTv.c.resolution() || ""); } catch {}
    if (curRes && curRes !== lastFrameResolution) {
      const isInitRes = !lastFrameResolution;
      lastFrameResolution = curRes;
      scheduleAutoFitThenDisable(isInitRes ? "init" : "timeframe", isInitRes ? 500 : 350);
      let changedSel = false;
      for (const s of getShapes()) {
        if (state.selectedIds.has(s.id) && !isShapeVisibleOnTf(s, frameTv)) {
          state.selectedIds.delete(s.id);
          if (state.selectedId === s.id) state.selectedId = null;
          changedSel = true;
        }
      }
      if (changedSel) {
        state.selectedId = state.selectedId || Array.from(state.selectedIds)[0] || null;
        refreshPropBar();
      }
    }
  }
  if (!legacyMigrated && frameTv) legacyMigrated = migrateLegacyShapes();
  syncOverlayBounds();
  ctx.clearRect(0, 0, chartRect.width, chartRect.height);
  if (axisRect.width > 0) axisCtx.clearRect(0, 0, axisRect.width, axisRect.height);
  try { drawReplayMask(); } catch {}
  try { drawAlertLines(); } catch {}
  for (const s of getShapes()) {
    if (!isShapeVisibleOnTf(s, frameTv)) continue;
    drawShape(s, s.id === state.selectedId || state.selectedIds.has(s.id), s.id === state.hoverId);
  }
  if (state.drawCrosshair && state.tool !== "cursor" && state.tool !== "eraser" && !state.nativeTvMode) {
    const chX = Math.round(state.magnetSnap ? state.magnetSnap.x : state.drawCrosshair.x) + 0.5;
    const chY = Math.round(state.magnetSnap ? state.magnetSnap.y : state.drawCrosshair.y) + 0.5;
    ctx.save();
    ctx.strokeStyle = "rgba(149, 152, 161, 0.55)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(chX, 0);
    ctx.lineTo(chX, chartRect.height);
    ctx.moveTo(0, chY);
    ctx.lineTo(chartRect.width, chY);
    ctx.stroke();
    ctx.restore();
  }
  if (state.magnetSnap) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(state.magnetSnap.x, state.magnetSnap.y, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(41, 98, 255, 0.22)";
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "#2962ff";
    ctx.stroke();
    ctx.restore();
  }
  if (state.selectBox) {
    const bx = Math.min(state.selectBox.startX, state.selectBox.curX);
    const by = Math.min(state.selectBox.startY, state.selectBox.curY);
    const bw = Math.abs(state.selectBox.curX - state.selectBox.startX);
    const bh = Math.abs(state.selectBox.curY - state.selectBox.startY);
    ctx.save();
    ctx.fillStyle = "rgba(41, 98, 255, 0.12)";
    ctx.strokeStyle = "#2962ff";
    ctx.lineWidth = 1;
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeRect(bx, by, bw, bh);
    ctx.restore();
  }
  frameTv = null;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__TV_FREE_APP__ = {
  resetAutoScale: () => scheduleAutoFitThenDisable("manual", 0),
  toggle: () => {
    state.visible = !state.visible;
    statusPill.style.display = state.visible ? "flex" : "none";
    overlay.style.display = state.visible ? "block" : "none";
    axisOverlay.style.display = state.visible && axisRect.width > 0 ? "block" : "none";
    if (!state.visible) {
      propBar.style.display = "none";
      closePopover();
    } else {
      refreshPropBar();
    }
  },
};
  }

if (document.body && document.head) {
  startOverlay();
} else {
  window.addEventListener("DOMContentLoaded", startOverlay, { once: true });
}
}) ();