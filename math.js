// ===== 数学：答えを入力して判定 ＋ 手書きの計算スペース =====

// 答え入力にする問題（計算問題）
function isInputQ(q) {
  return !!GENS[q.id] && !["alg:prop:which", "alg:simul:add", "alg:simul:sub", "alg:eq2:sym", "geo:angle:sides"].includes(q.id);
}

// "x = −3" / "6π cm²" / "4x − 3" / "11.1%" などを {x, π, c} の形にする
function parseAns(str) {
  let s = String(str).replace(/[−ー－]/g, "-").replace(/\s/g, "").replace(/^x=/, "")
    .replace(/(g\/cm³|cm³|cm²|cm|°|%)$/, "");
  if (!s) return null;
  const terms = s.match(/[+-]?[^+-]+/g);
  if (!terms || terms.join("") !== s) return null;
  const v = { x: 0, "π": 0, c: 0 };
  for (const t of terms) {
    const m = t.match(/^([+-]?)(\d*\.?\d*)([xπ]?)$/);
    if (!m || (m[2] === "" && m[3] === "")) return null;
    const n = (m[2] === "" ? 1 : parseFloat(m[2])) * (m[1] === "-" ? -1 : 1);
    if (!Number.isFinite(n)) return null;
    v[m[3] || "c"] += n;
  }
  return v;
}
function sameAns(mine, correct) {
  const a = parseAns(mine), b = parseAns(correct);
  if (!a || !b) return false;
  const close = (p, q) => Math.abs(p - q) < (Number.isInteger(q) ? 1e-9 : 0.051);
  return close(a.x, b.x) && close(a["π"], b["π"]) && close(a.c, b.c);
}

// ---------- 手書きの計算スペース ----------
function makeScratch(box) {
  box.innerHTML = `<div class="scr-head"><span>✏️ 計算スペース（指やペンで書けるよ）</span><button class="scr-clear">けす</button></div><canvas class="scr"></canvas>`;
  const cv = box.querySelector("canvas"), ctx = cv.getContext("2d");
  const dpr = window.devicePixelRatio || 1;
  const w = box.clientWidth || 600, h = Math.round(Math.min(320, Math.max(220, window.innerHeight * 0.3)));
  cv.width = w * dpr; cv.height = h * dpr; cv.style.width = w + "px"; cv.style.height = h + "px";
  const clear = () => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height); ctx.scale(dpr, dpr); drawn = false; };
  let drawn = false, down = false, lx = 0, ly = 0;
  clear();
  ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#1f2937";
  const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener("pointerdown", (e) => { down = true; [lx, ly] = pos(e); cv.setPointerCapture(e.pointerId); e.preventDefault(); });
  cv.addEventListener("pointermove", (e) => {
    if (!down) return;
    const [x, y] = pos(e);
    ctx.lineWidth = e.pointerType === "pen" ? 1.5 + (e.pressure || 0.5) * 2 : 2.5;
    ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(x, y); ctx.stroke();
    lx = x; ly = y; drawn = true; e.preventDefault();
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach((t) => cv.addEventListener(t, () => (down = false)));
  box.querySelector(".scr-clear").onclick = clear;
  return {
    get drawn() { return drawn; },
    image() {
      // 小さくして保存（容量節約）
      const tw = 480, th = Math.round((cv.height / cv.width) * tw);
      const t = document.createElement("canvas"); t.width = tw; t.height = th;
      t.getContext("2d").drawImage(cv, 0, 0, tw, th);
      return t.toDataURL("image/jpeg", 0.55);
    },
  };
}

// 途中式の保存（最新30件）
const SCR_KEY = "benkyo_scratch";
function loadScratch() { try { return JSON.parse(localStorage.getItem(SCR_KEY)) || []; } catch { return []; } }
function saveScratch(item) {
  let list = loadScratch();
  list.push(item);
  list = list.slice(-30);
  try { localStorage.setItem(SCR_KEY, JSON.stringify(list)); }
  catch { list = list.slice(-10); try { localStorage.setItem(SCR_KEY, JSON.stringify(list)); } catch {} }
  if (window.Sync && Sync.pushScratch) Sync.pushScratch(list);
}

// ---------- 入力式の問題画面 ----------
function showInput(q, tag) {
  const pre = /^x =/.test(q.answer) ? "x =" : "";
  const unit = (q.answer.match(/(g\/cm³|cm³|cm²|cm|°|%)$/) || [""])[0];
  const hasX = q.answer.includes("x") && !pre, hasPi = q.answer.includes("π");
  const keys = ["7", "8", "9", "del", "4", "5", "6", "−", "1", "2", "3", ".", "0", hasX ? "x" : "", hasX ? "+" : "", hasPi ? "π" : ""];
  let val = "";
  app().innerHTML = `${progressBar()}
    <div class="card">${tag}
      <div class="q">${esc(q.q).replace(/\n/g, "<br>")}</div>
      <div class="scrbox"></div>
      <div class="inrow"><span class="pre">${pre}</span><div class="inbox"><span class="cur"></span></div><span class="unit">${unit.trim()}</span></div>
      <div class="pad">${keys.map((k) => k === "del" ? `<button class="key del" data-k="del">⌫</button>` : k ? `<button class="key" data-k="${k}">${k}</button>` : `<span></span>`).join("")}</div>
      <button class="big check" disabled>こたえあわせ</button>
      <button class="giveup">わからない（答えを見る）</button>
      <div class="fb"></div>
    </div>`;
  $(".quit").onclick = confirmQuit;
  const pad = makeScratch($(".scrbox"));
  const draw = () => {
    $(".inbox").innerHTML = (val ? esc(val) : `<span class="ph">答えを入力</span>`) + `<span class="cur"></span>`;
    $(".check").disabled = !val;
  };
  draw();
  app().querySelectorAll(".key").forEach((b) => b.onclick = () => {
    const k = b.dataset.k;
    if (k === "del") val = val.slice(0, -1);
    else if (val.length < 14) val += k === "+" ? " + " : k === "−" && val && !/[+−]\s*$/.test(val) ? " − " : k;
    draw();
  });
  const done = (mine, ok) => {
    app().querySelectorAll(".key, .check, .giveup").forEach((b) => (b.disabled = true));
    $(".pad").classList.add("used");
    $(".inbox").classList.add(ok ? "right" : "wrong");
    if (pad.drawn) saveScratch({ t: Date.now(), id: q.id, q: q.q, ans: q.answer, mine, ok, dev: window.Sync ? Sync.devName : "", img: pad.image() });
    finishAnswer(q, ok);
  };
  $(".check").onclick = () => done(val, sameAns(val, q.answer));
  $(".giveup").onclick = () => done("（わからない）", false);
}
