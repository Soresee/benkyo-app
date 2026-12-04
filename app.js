// ===== アプリ本体 =====
const KEY = "benkyo_v1";
const SESSION_LEN = 10;

// ---------- 記録の保存 ----------
function load() {
  try { return Object.assign(blank(), JSON.parse(localStorage.getItem(KEY)) || {}); }
  catch { return blank(); }
}
function blank() { return { stats: {}, log: [], points: 0, days: {}, eikenDate: "", updated: 0 }; }
let DB = load();
function save() { DB.updated = Date.now(); localStorage.setItem(KEY, JSON.stringify(DB)); }
const today = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };

function record(q, ok) {
  const s = (DB.stats[q.id] ||= { c: 0, w: 0, last: 0, lastOk: true });
  ok ? s.c++ : s.w++;
  s.last = Date.now(); s.lastOk = ok;
  DB.days[today()] = (DB.days[today()] || 0) + 1;
  if (ok) DB.points += 10;
  save();
}
function streakDays() {
  let n = 0; const d = new Date();
  if (!DB.days[today()]) d.setDate(d.getDate() - 1);
  for (;;) {
    const k = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    if (!DB.days[k]) break; n++; d.setDate(d.getDate() - 1);
  }
  return n;
}

// ---------- 問題バンク ----------
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function buildBank() {
  const bank = [];
  VOCAB.forEach(([en, ja], i) => {
    bank.push({ id: "eng:vocab:" + en, s: "eng", u: "vocab", make: () => {
      const others = shuffle(VOCAB.filter((v) => v[0] !== en)).slice(0, 3).map((v) => v[1]);
      return { q: `「${en}」の意味は？`, choices: [ja, ...others], exp: `${en} ＝ ${ja}`, speak: en };
    }});
    bank.push({ id: "eng:vocabR:" + en, s: "eng", u: "vocabR", make: () => {
      const others = shuffle(VOCAB.filter((v) => v[0] !== en)).slice(0, 3).map((v) => v[0]);
      return { q: `「${ja}」を英語でいうと？`, choices: [en, ...others], exp: `${ja} ＝ ${en}`, speak: en };
    }});
  });
  GRAMMAR.forEach(([q, c, e], i) => bank.push({ id: "eng:gram:" + i, s: "eng", u: "gram", make: () => ({ q: "（ ）に入るのは？\n" + q, choices: c, exp: e, speak: q.replace("( )", c[0]) }) }));
  CONV.forEach(([q, c, e], i) => bank.push({ id: "eng:conv:" + i, s: "eng", u: "conv", make: () => ({ q: q.replace(" B: ", "\nB: "), choices: c, exp: e }) }));
  ORDER.forEach(([ja, en], i) => bank.push({ id: "eng:order:" + i, s: "eng", u: "order", make: () => ({ type: "order", q: ja, answer: en, exp: en + ".", speak: en }) }));
  GEO_STATIC.forEach(([u, q, c, e], i) => bank.push({ id: "geo:" + u + ":s" + i, s: "geo", u, make: () => ({ q, choices: c, exp: e }) }));
  CHEM.forEach(([u, q, c, e], i) => bank.push({ id: "chem:" + u + ":s" + i, s: "chem", u, make: () => ({ q, choices: c, exp: e }) }));
  for (const k of Object.keys(GENS)) {
    const [s, u] = k.split(":");
    // 計算問題は出やすくするため2枠
    bank.push({ id: k, s, u, make: GENS[k], gen: true });
    if (s === "alg" || s === "geo") bank.push({ id: k, s, u, make: GENS[k], gen: true });
  }
  return bank;
}
const BANK = buildBank();

// 苦手なものほど出やすくする
function weight(item) {
  const st = DB.stats[item.id];
  if (!st) return 3;                       // まだやっていない
  let w = 1 + st.w * 2 - st.c * 0.5;
  if (!st.lastOk) w += 4;                  // 前回まちがえた
  const days = (Date.now() - st.last) / 864e5;
  w += Math.min(days, 5) * 0.4;            // 時間がたったら復習
  return Math.max(0.3, w);
}
function pickSession(filter, n, reviewOnly) {
  let pool = BANK.filter(filter);
  if (reviewOnly) pool = pool.filter((it) => DB.stats[it.id] && !DB.stats[it.id].lastOk);
  const out = [];
  while (out.length < n && pool.length) {
    const tot = pool.reduce((a, it) => a + weight(it), 0);
    let r = Math.random() * tot, i = 0;
    for (; i < pool.length; i++) { r -= weight(pool[i]); if (r <= 0) break; }
    const it = pool[Math.min(i, pool.length - 1)];
    if (!it.gen) pool = pool.filter((p) => p !== it);
    // 同じ計算問題は2回まで
    if (it.gen && out.filter((o) => o.id === it.id).length >= 2) { pool = pool.filter((p) => p.id !== it.id); continue; }
    const made = it.make();
    out.push(Object.assign({ id: it.id, s: it.s, u: it.u }, made, made.choices ? { answer: made.choices[0], choices: shuffle(made.choices) } : {}));
  }
  return out;
}

// ---------- 画面 ----------
const $ = (sel) => document.querySelector(sel);
const app = () => $("#app");
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function speak(text) {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-US"; u.rate = 0.85;
  const v = speechSynthesis.getVoices().find((v) => v.lang && v.lang.startsWith("en"));
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}

function home() {
  const todayN = DB.days[today()] || 0;
  const review = BANK.filter((it) => DB.stats[it.id] && !DB.stats[it.id].lastOk).length;
  let eiken = "";
  if (DB.eikenDate) {
    const left = Math.ceil((new Date(DB.eikenDate + "T00:00") - new Date(today() + "T00:00")) / 864e5);
    if (left >= 0) eiken = `<div class="eiken">英検まで あと <b>${left}</b> 日</div>`;
  }
  app().innerHTML = `
    <header class="top">
      <div class="stat"><span>⭐</span><b>${DB.points}</b><small>ポイント</small></div>
      <div class="stat"><span>🔥</span><b>${streakDays()}</b><small>日れんぞく</small></div>
      <div class="stat"><span>✏️</span><b>${todayN}</b><small>今日の問題</small></div>
    </header>
    ${eiken}
    <h2>どれをやる？</h2>
    <div class="grid">
      ${Object.entries(SUBJECTS).map(([k, s]) => `
        <button class="subj" style="--c:${s.color}" data-subj="${k}">
          <span class="ic">${s.icon}</span><span>${s.name}</span>
          <small>${accuracy((it) => it.s === k)}</small>
        </button>`).join("")}
    </div>
    <button class="big mix" data-mix>🎲 ぜんぶミックス（10問）</button>
    <button class="big review" data-review ${review ? "" : "disabled"}>🔁 まちがえた問題をやり直す（${review}問）</button>
    <nav class="links">
      <button data-go="report">📊 記録を見る</button>
      <button data-go="settings">⚙️ 設定・記録の引き継ぎ</button>
    </nav>`;
  app().querySelectorAll("[data-subj]").forEach((b) => b.onclick = () => unitMenu(b.dataset.subj));
  $("[data-mix]").onclick = () => startSession(() => true, "ミックス");
  $("[data-review]").onclick = () => startSession(() => true, "やり直し", true);
  app().querySelectorAll("[data-go]").forEach((b) => b.onclick = () => (b.dataset.go === "report" ? report() : settings()));
}

function accuracy(filter) {
  let c = 0, w = 0;
  const seen = new Set();
  BANK.filter(filter).forEach((it) => { if (seen.has(it.id)) return; seen.add(it.id); const s = DB.stats[it.id]; if (s) { c += s.c; w += s.w; } });
  return c + w ? `正答率 ${Math.round((c / (c + w)) * 100)}%` : "まだやっていない";
}

function unitMenu(s) {
  const S = SUBJECTS[s];
  app().innerHTML = `
    <button class="back">← もどる</button>
    <h2>${S.icon} ${S.name}</h2>
    <button class="big" style="background:${S.color}" data-u="">この教科をぜんぶ（10問）</button>
    <div class="grid">
      ${Object.entries(UNITS[s]).map(([u, name]) => `
        <button class="unit" style="--c:${S.color}" data-u="${u}"><span>${name}</span><small>${accuracy((it) => it.s === s && it.u === u)}</small></button>`).join("")}
    </div>`;
  $(".back").onclick = home;
  app().querySelectorAll("[data-u]").forEach((b) => b.onclick = () => {
    const u = b.dataset.u;
    startSession((it) => it.s === s && (!u || it.u === u), S.short + (u ? "・" + UNITS[s][u] : ""));
  });
}

// ---------- 出題 ----------
let SES = null;
function startSession(filter, title, reviewOnly) {
  const qs = pickSession(filter, SESSION_LEN, reviewOnly);
  if (!qs.length) { alertBox("問題がありません"); return; }
  SES = { qs, i: 0, ok: 0, title, wrong: [], start: Date.now() };
  showQ();
}

function progressBar() {
  return `<div class="prog"><div style="width:${(SES.i / SES.qs.length) * 100}%"></div></div>
    <div class="qhead"><button class="quit">✕</button><span>${esc(SES.title)}</span><span>${SES.i + 1} / ${SES.qs.length}</span></div>`;
}

function showQ() {
  const q = SES.qs[SES.i];
  const S = SUBJECTS[q.s];
  const tag = `<div class="tag" style="background:${S.color}">${S.short}・${UNITS[q.s][q.u]}</div>`;
  if (q.type === "order") return showOrder(q, tag);
  app().innerHTML = `${progressBar()}
    <div class="card">${tag}
      <div class="q">${esc(q.q).replace(/\n/g, "<br>")}${q.u === "vocab" ? ` <button class="spk">🔊</button>` : ""}</div>
      <div class="choices">${q.choices.map((c, i) => `<button class="ch" data-i="${i}">${esc(c)}</button>`).join("")}</div>
      <div class="fb"></div>
    </div>`;
  $(".quit").onclick = confirmQuit;
  const spk = $(".spk"); if (spk) spk.onclick = () => speak(q.speak);
  app().querySelectorAll(".ch").forEach((b) => b.onclick = () => answer(q, q.choices[b.dataset.i], b));
}

function showOrder(q, tag) {
  const words = q.answer.split(" ").map((w, i) => (i === 0 && w !== "I" ? w.toLowerCase() : w));
  const tiles = shuffle(words.map((w, i) => ({ w, i })));
  let picked = [];
  app().innerHTML = `${progressBar()}
    <div class="card">${tag}
      <div class="q">${esc(q.q)}<br><small>英語の単語を正しい順にタップしよう</small></div>
      <div class="ans-row"></div>
      <div class="tiles"></div>
      <button class="big check" disabled>こたえあわせ</button>
      <div class="fb"></div>
    </div>`;
  $(".quit").onclick = confirmQuit;
  const draw = () => {
    $(".ans-row").innerHTML = picked.map((t, k) => `<button class="tile on" data-k="${k}">${esc(t.w)}</button>`).join("") || `<span class="ph">ここに並ぶよ</span>`;
    $(".tiles").innerHTML = tiles.map((t, k) => picked.includes(t) ? `<span class="tile ghost">${esc(t.w)}</span>` : `<button class="tile" data-t="${k}">${esc(t.w)}</button>`).join("");
    $(".check").disabled = picked.length !== words.length;
    app().querySelectorAll("[data-t]").forEach((b) => b.onclick = () => { picked.push(tiles[b.dataset.t]); draw(); });
    app().querySelectorAll("[data-k]").forEach((b) => b.onclick = () => { picked.splice(+b.dataset.k, 1); draw(); });
  };
  draw();
  $(".check").onclick = () => {
    const mine = picked.map((t) => t.w).join(" ");
    const ok = mine.toLowerCase() === q.answer.toLowerCase();
    app().querySelectorAll(".tile").forEach((b) => (b.disabled = true));
    $(".check").remove();
    finishAnswer(q, ok);
  };
}

function answer(q, chosen, btn) {
  const ok = chosen === q.answer;
  app().querySelectorAll(".ch").forEach((b) => {
    b.disabled = true;
    if (q.choices[b.dataset.i] === q.answer) b.classList.add("right");
  });
  if (!ok) btn.classList.add("wrong");
  finishAnswer(q, ok);
}

const PRAISE = ["すごい！", "正解！", "いいね！", "その調子！", "ばっちり！", "さすが！"];
const CHEER = ["おしい！", "ドンマイ！", "次はできる！", "覚えちゃおう！"];
function finishAnswer(q, ok) {
  record(q, ok);
  if (ok) SES.ok++; else SES.wrong.push(q);
  const fb = $(".fb");
  fb.className = "fb " + (ok ? "good" : "bad");
  fb.innerHTML = `
    <div class="res">${ok ? "⭕ " + pick(PRAISE) + " <small>+10</small>" : "❌ " + pick(CHEER)}</div>
    ${ok ? "" : `<div class="correct">こたえ：<b>${esc(q.answer)}</b></div>`}
    <div class="exp">💡 ${esc(q.exp)}</div>
    ${q.speak && q.s === "eng" ? `<button class="spk2">🔊 発音をきく</button>` : ""}
    <button class="big next">${SES.i + 1 < SES.qs.length ? "次へ →" : "結果を見る"}</button>`;
  const s2 = $(".spk2"); if (s2) s2.onclick = () => speak(q.speak);
  $(".next").onclick = () => { SES.i++; SES.i < SES.qs.length ? showQ() : result(); };
  fb.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function result() {
  const n = SES.qs.length, ok = SES.ok, pct = Math.round((ok / n) * 100);
  DB.log.push({ t: Date.now(), title: SES.title, n, ok, sec: Math.round((Date.now() - SES.start) / 1000) });
  if (pct === 100) DB.points += 30;
  save();
  const msg = pct === 100 ? "🎉 全問正解！ボーナス +30" : pct >= 80 ? "😄 よくできました！" : pct >= 50 ? "🙂 いい感じ！まちがえた所を見直そう" : "💪 まちがえた問題は「やり直し」で復習できるよ";
  app().innerHTML = `
    <div class="card result">
      <div class="score">${ok} <small>/ ${n}</small></div>
      <div class="msg">${msg}</div>
      ${SES.wrong.length ? `<h3>まちがえた問題</h3><ul class="wl">${SES.wrong.map((q) => `<li>${esc(q.q).replace(/\n/g, " ")}<br><b>→ ${esc(q.answer)}</b></li>`).join("")}</ul>` : ""}
      <button class="big again">もう10問やる</button>
      <button class="big ghostbtn home">ホームへ</button>
    </div>`;
  const last = SES;
  $(".again").onclick = () => startSession(sessFilterFromTitle(last), last.title);
  $(".home").onclick = home;
}
function sessFilterFromTitle(last) {
  const ids = new Set(last.qs.map((q) => q.s + ":" + q.u));
  const subj = new Set(last.qs.map((q) => q.s));
  if (last.title === "ミックス" || last.title === "やり直し") return () => true;
  if (last.title.includes("・")) return (it) => ids.has(it.s + ":" + it.u);
  return (it) => subj.has(it.s);
}

function confirmQuit() {
  if (confirmBox("やめてホームにもどる？（ここまでの記録は保存されます）")) home();
}
// iPadで alert/confirm が出ない環境でも動くように
function confirmBox(msg) { try { return window.confirm(msg); } catch { return true; } }
function alertBox(msg) { try { window.alert(msg); } catch {} }

// ---------- 記録 ----------
function report() {
  const rows = [];
  for (const [s, S] of Object.entries(SUBJECTS)) {
    for (const [u, name] of Object.entries(UNITS[s])) {
      let c = 0, w = 0; const seen = new Set();
      BANK.forEach((it) => { if (it.s !== s || it.u !== u || seen.has(it.id)) return; seen.add(it.id); const st = DB.stats[it.id]; if (st) { c += st.c; w += st.w; } });
      rows.push({ s, S, name, c, w, p: c + w ? Math.round((c / (c + w)) * 100) : null });
    }
  }
  const weak = Object.entries(DB.stats).filter(([, st]) => st.w > 0).sort((a, b) => (b[1].w - b[1].c * 0.5) - (a[1].w - a[1].c * 0.5)).slice(0, 15);
  const nameOf = (id) => {
    const [s, u, ...rest] = id.split(":");
    const S = SUBJECTS[s]; if (!S) return id;
    const it = BANK.find((b) => b.id === id);
    let label = UNITS[s][u] || u;
    if (u === "vocab" || u === "vocabR") label += "「" + rest.join(":") + "」";
    else if (it && !it.gen) { try { label += "：" + it.make().q.replace("（ ）に入るのは？\n", "").replace(/\n/g, " ").slice(0, 40); } catch {} }
    else label += "（計算）";
    return S.short + "・" + label;
  };
  const days = Object.entries(DB.days).sort().slice(-14);
  app().innerHTML = `
    <button class="back">← もどる</button>
    <h2>📊 記録</h2>
    <div class="card">
      <h3>単元ごとの正答率</h3>
      <table class="rep">${rows.map((r) => `<tr><td><span class="dot" style="background:${r.S.color}"></span>${r.S.short}・${r.name}</td>
        <td class="bar"><div style="width:${r.p ?? 0}%;background:${r.p == null ? "#ddd" : r.p >= 80 ? "#10b981" : r.p >= 50 ? "#f59e0b" : "#ef4444"}"></div></td>
        <td class="num">${r.p == null ? "−" : r.p + "%"}<small> (${r.c + r.w}問)</small></td></tr>`).join("")}</table>
    </div>
    <div class="card">
      <h3>苦手な問題 TOP15</h3>
      ${weak.length ? `<ol class="weak">${weak.map(([id, st]) => `<li>${esc(nameOf(id))} <small>×${st.w} ⭕${st.c}</small></li>`).join("")}</ol>` : "<p>まだありません</p>"}
    </div>
    <div class="card">
      <h3>最近の勉強（日ごとの問題数）</h3>
      ${days.length ? `<table class="rep">${days.map(([d, n]) => `<tr><td>${d}</td><td class="bar"><div style="width:${Math.min(100, n)}%;background:#3b82f6"></div></td><td class="num">${n}問</td></tr>`).join("")}</table>` : "<p>まだありません</p>"}
    </div>`;
  $(".back").onclick = home;
}

// ---------- 設定・引き継ぎ ----------
function settings() {
  app().innerHTML = `
    <button class="back">← もどる</button>
    <h2>⚙️ 設定</h2>
    <div class="card">
      <h3>英検の試験日</h3>
      <input type="date" class="eik" value="${DB.eikenDate || ""}">
      <p class="note">ホーム画面に「あと何日」が出ます。</p>
    </div>
    <div class="card">
      <h3>記録の引き継ぎ</h3>
      <p class="note">ほかの端末（iPhoneなど）に記録を移すときに使います。<br>①「記録をコピー」→ メッセージやメモで送る → ②移したい端末で貼りつけて「読み込む」</p>
      <button class="big exp">📋 記録をコピー</button>
      <textarea class="imp" placeholder="ここにコピーした記録を貼りつけ"></textarea>
      <button class="big ghostbtn impbtn">📥 読み込む（今の記録と合わせる）</button>
      <div class="msgbox"></div>
    </div>
    <div class="card">
      <p class="note">アプリ版 ${APP_VERSION}・問題数 ${new Set(BANK.map((b) => b.id)).size}種類（計算問題は毎回ちがう数字）</p>
    </div>`;
  $(".back").onclick = home;
  $(".eik").onchange = (e) => { DB.eikenDate = e.target.value; save(); };
  $(".exp").onclick = async () => {
    const code = "BK1:" + btoa(unescape(encodeURIComponent(JSON.stringify(DB))));
    try { await navigator.clipboard.writeText(code); $(".msgbox").textContent = "コピーしました！"; }
    catch { $(".imp").value = code; $(".imp").select(); $(".msgbox").textContent = "下の欄の文字を全部選んでコピーしてください"; }
  };
  $(".impbtn").onclick = () => {
    try {
      const raw = $(".imp").value.trim();
      const other = JSON.parse(decodeURIComponent(escape(atob(raw.replace(/^BK1:/, "")))));
      mergeDB(other); save();
      $(".msgbox").textContent = "読み込みました！";
    } catch { $(".msgbox").textContent = "読み込めませんでした。コピーした文字を全部貼りつけたか確認してください。"; }
  };
}
function mergeDB(o) {
  for (const [id, st] of Object.entries(o.stats || {})) {
    const m = DB.stats[id];
    if (!m) DB.stats[id] = st;
    else { DB.stats[id] = { c: Math.max(m.c, st.c), w: Math.max(m.w, st.w), last: Math.max(m.last, st.last), lastOk: m.last >= st.last ? m.lastOk : st.lastOk }; }
  }
  for (const [d, n] of Object.entries(o.days || {})) DB.days[d] = Math.max(DB.days[d] || 0, n);
  const seen = new Set(DB.log.map((l) => l.t));
  for (const l of o.log || []) if (!seen.has(l.t)) DB.log.push(l);
  DB.log.sort((a, b) => a.t - b.t);
  DB.points = Math.max(DB.points, o.points || 0);
  if (!DB.eikenDate && o.eikenDate) DB.eikenDate = o.eikenDate;
}

// ---------- 起動 ----------
const APP_VERSION = "1.0";
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
if (typeof window !== "undefined") window.addEventListener("load", home);
