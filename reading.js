// ===== 📖 今日の読書（感想 ＋ 読解クイズ） =====
let READINGS = [];
function loadReadings() {
  return fetch("reading.json", { cache: "no-store" }).then((r) => r.json()).then((d) => { READINGS = d.items || []; })
    .catch(() => caches && caches.match ? caches.match("reading.json").then((r) => r && r.json()).then((d) => { if (d) READINGS = d.items || []; }).catch(() => {}) : null);
}
const readDone = (id) => V().reading && V().reading[id];

function nextReading() {
  // まだ読んでいないもののうち、いちばん古い日付のもの
  return READINGS.filter((r) => !readDone(r.id)).sort((a, b) => a.date.localeCompare(b.date))[0];
}

function readingCard() {
  if (!READINGS.length) return "";
  const r = nextReading();
  const done = READINGS.filter((x) => readDone(x.id)).length;
  return r
    ? `<button class="big readbtn" data-read="${r.id}">📖 今日の読書：${esc(r.title)}</button>`
    : `<div class="readdone">📖 読書はぜんぶ終わり！（${done}本読んだよ）</div>`;
}

function showReading(id) {
  app().classList.remove("wide");
  SCREEN = "reading";
  const r = READINGS.find((x) => x.id === id); if (!r) return home();
  app().innerHTML = `
    <button class="back">← もどる</button>
    <div class="card">
      <div class="tag" style="background:#8b5cf6">📖 今日の読書</div>
      <div class="q">${rb(r.title_ruby || r.title)}</div>
      ${r.note ? `<p class="note">${rb(r.note)}</p>` : ""}
      <a class="big readlink" href="${esc(r.url)}" target="_blank" rel="noopener">① 記事を開いて読む ↗</a>
      ${(r.words || []).length ? `<details class="words"><summary>📝 むずかしい言葉リスト（わからない言葉は読みとばさずにここを見よう）</summary><ul>${r.words.map(([w, y, m]) => `<li><b><ruby>${esc(w)}<rt>${esc(y)}</rt></ruby></b>：${esc(m)}</li>`).join("")}</ul></details>` : ""}
      <p class="note">${navigator.onLine ? "読み終わったら、このアプリにもどってきてね。" : "✈️ オフラインです。Safariのリーディングリストに保存してあれば読めます。"}</p>
    </div>
    <div class="card">
      <p class="note">読み終わったら、まず読解クイズ。そのあと感想を書こう。</p>
      <button class="big tosq">② 読解クイズへ →</button>
    </div>`;
  $(".back").onclick = home;
  $(".tosq").onclick = () => {
    const qs = (r.quiz || []).map(([q, c, e], i) => ({ id: "read:" + id + ":" + i, s: "read", u: "quiz", q, answer: c[0], choices: shuffle(c), exp: e }));
    SES = { qs, i: 0, ok: 0, title: "読解：" + r.title, wrong: [], start: Date.now(), reading: { id, impression: null } };
    SCREEN = "quiz";
    qs.length ? showQ() : result();
  };
}

// クイズのあとに感想を書く画面
function showImpression() {
  const id = SES.reading.id, r = READINGS.find((x) => x.id === id) || {};
  SCREEN = "quiz";
  app().innerHTML = `
    <div class="card">
      <div class="tag" style="background:#8b5cf6">📖 ${esc(r.title || "")}</div>
      <p class="note">読解クイズ ${SES.ok} / ${SES.qs.length} 問正解！最後に感想を書こう。</p>
      <h3>③ 感想を書こう</h3>
      <div class="prompts">${(r.prompts || []).map((p) => `<div class="prompt">💬 ${rb(p)}</div>`).join("")}</div>
      <textarea class="imp2" placeholder="思ったことを自由に書いてね（3行くらいでOK）"></textarea>
      <div class="cnt"></div>
      <button class="big tosq" disabled>書けた！ →</button>
    </div>`;
  const ta = $(".imp2"), btn = $(".tosq");
  const draftKey = "benkyo_draft_" + id;
  ta.value = localStorage.getItem(draftKey) || "";
  const upd = () => { const n = ta.value.trim().length; $(".cnt").textContent = n + "文字" + (n < 30 ? "（30文字以上で完了できるよ）" : " 👍"); btn.disabled = n < 30; localStorage.setItem(draftKey, ta.value); };
  ta.oninput = upd; upd();
  btn.onclick = () => { SES.reading.impression = ta.value.trim(); result(); };
}

// 読書の結果を保存（result() から呼ばれる）
function saveReadingResult(ses) {
  const { id, impression } = ses.reading;
  DB.reading ||= {};
  DB.reading[id] = { impression, ok: ses.ok, n: ses.qs.length, t: Date.now() };
  DB.days[today()] = (DB.days[today()] || 0) + 1;
  DB.points += 30;
  localStorage.removeItem("benkyo_draft_" + id);
}

function readingReport() {
  const list = READINGS.filter((r) => readDone(r.id)).map((r) => ({ r, d: readDone(r.id) })).sort((a, b) => b.d.t - a.d.t);
  if (!list.length) return `<p class="note">まだありません。</p>`;
  return list.map(({ r, d }) => `
    <div class="scritem">
      <div class="scrq"><b>${esc(r.title)}</b><br><small>${new Date(d.t).toLocaleDateString("ja-JP")}　読解クイズ ${d.ok}/${d.n}</small></div>
      <div class="impview">${esc(d.impression).replace(/\n/g, "<br>")}</div>
    </div>`).join("");
}
