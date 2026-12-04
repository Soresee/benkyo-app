// ===== 自動で問題を作る（数学・化学の計算） =====
const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const nz = (a, b) => { let n; do { n = R(a, b); } while (n === 0); return n; };
const M = "−"; // 表示用マイナス
const fmt = (n) => (n < 0 ? M + Math.abs(n) : String(n));
const par = (n) => (n < 0 ? "(" + fmt(n) + ")" : String(n));

// 数の選択肢（正解 + まぎらわしい答え）
function numChoices(ans, extra = [], show = fmt, positive = false) {
  const set = new Set([ans]);
  const ok = (c) => Number.isInteger(c) && (!positive || c > 0);
  const cands = [...extra, -ans, ans + 1, ans - 1, ans + 2, ans - 2, ans * 2, ans + 10, ans - 10, ans + 3, ans + 5];
  for (const c of cands) { if (set.size >= 4) break; if (ok(c)) set.add(c); }
  while (set.size < 4) { const c = ans + R(-9, 9); if (ok(c)) set.add(c); }
  return [...set].map(show);
}

// ax + b の表示
function lin(a, b, v = "x") {
  let s = a === 0 ? "" : a === 1 ? v : a === -1 ? M + v : fmt(a) + v;
  if (b !== 0) s += s ? (b > 0 ? " + " + b : " " + M + " " + Math.abs(b)) : fmt(b);
  return s || "0";
}

const GENS = {
  // ---------- 正負の数 ----------
  "alg:pm:add": () => {
    const a = nz(-12, 12), b = nz(-12, 12), ans = a + b;
    return { q: `${par(a)} + ${par(b)} を計算しよう`, choices: numChoices(ans, [a - b, -(a - b)]),
      exp: `${fmt(a)} に ${fmt(b)} をたすと ${fmt(ans)}。符号がちがうときは、絶対値の大きいほうから小さいほうをひいて、大きいほうの符号をつける。` };
  },
  "alg:pm:sub": () => {
    const a = nz(-12, 12), b = nz(-12, 12), ans = a - b;
    return { q: `${par(a)} − ${par(b)} を計算しよう`, choices: numChoices(ans, [a + b]),
      exp: `ひき算は「符号を変えてたし算」。${par(a)} − ${par(b)} = ${par(a)} + ${par(-b)} = ${fmt(ans)}` };
  },
  "alg:pm:mul": () => {
    const a = nz(-9, 9), b = nz(-9, 9), ans = a * b;
    return { q: `${par(a)} × ${par(b)} を計算しよう`, choices: numChoices(ans),
      exp: `同じ符号どうしのかけ算は＋、ちがう符号は−。答えは ${fmt(ans)}` };
  },
  "alg:pm:div": () => {
    const b = nz(-9, 9), ans = nz(-9, 9), a = ans * b;
    return { q: `${par(a)} ÷ ${par(b)} を計算しよう`, choices: numChoices(ans),
      exp: `わり算も符号のルールはかけ算と同じ。答えは ${fmt(ans)}` };
  },
  "alg:pm:pow": () => {
    const a = R(2, 5), t = R(0, 1);
    const q = t ? `(${M}${a})²` : `${M}${a}²`;
    const ans = t ? a * a : -(a * a);
    return { q: `${q} を計算しよう`, choices: numChoices(ans, [-ans, a * 2, -a * 2]),
      exp: t ? `(${M}${a})² = (${M}${a})×(${M}${a}) = ${a * a}` : `${M}${a}² は ${a}² にマイナスをつけたもの。${M}(${a}×${a}) = ${fmt(ans)}` };
  },
  "alg:pm:mix": () => {
    const a = nz(-10, 10), b = nz(-6, 6), c = nz(-6, 6), ans = a + b * c;
    return { q: `${fmt(a)} + ${par(b)} × ${par(c)} を計算しよう`, choices: numChoices(ans, [(a + b) * c]),
      exp: `かけ算を先に計算！ ${par(b)}×${par(c)} = ${fmt(b * c)}、${fmt(a)} + ${par(b * c)} = ${fmt(ans)}` };
  },
  // ---------- 文字式 ----------
  "alg:expr:combine": () => {
    let a, b, c, d, A, B;
    do { a = nz(-7, 7); b = nz(-9, 9); c = nz(-7, 7); d = nz(-9, 9); A = a + c; B = b + d; } while (A === 0 || B === 0);
    const ans = lin(A, B);
    const wrong = [lin(A, -B), lin(a - c, B), lin(A + B, 0), lin(-A, B), lin(A, b - d)];
    return { q: `(${lin(a, b)}) + (${lin(c, d)}) を計算しよう`, choices: uniq4(ans, wrong),
      exp: `x の項どうし、数どうしをまとめる。${fmt(a)}x + ${par(c)}x = ${fmt(A)}x、${fmt(b)} + ${par(d)} = ${fmt(B)}` };
  },
  "alg:expr:dist": () => {
    const k = nz(-5, 5), a = nz(-5, 5), b = nz(-6, 6);
    const ans = lin(k * a, k * b);
    const wrong = [lin(k * a, b), lin(k * a, -k * b), lin(a, k * b), lin(k + a, k + b), lin(-k * a, k * b)];
    return { q: `${k === -1 ? M : k === 1 ? "" : fmt(k)}(${lin(a, b)}) を計算しよう`, choices: uniq4(ans, wrong),
      exp: `かっこの中の両方に ${fmt(k)} をかける（分配法則）。${fmt(k)}×${par(a)}x = ${fmt(k * a)}x、${fmt(k)}×${par(b)} = ${fmt(k * b)}` };
  },
  "alg:expr:sub": () => {
    const a = nz(-5, 5), b = nz(-9, 9), x = nz(-5, 5), ans = a * x + b;
    return { q: `x = ${fmt(x)} のとき、${lin(a, b)} の値は？`, choices: numChoices(ans, [a * -x + b, a + x + b]),
      exp: `x に (${fmt(x)}) を代入。${fmt(a)}×${par(x)} ${b < 0 ? M + " " + Math.abs(b) : "+ " + b} = ${fmt(ans)}` };
  },
  // ---------- 方程式 ----------
  "alg:eq:simple": () => {
    const a = nz(-6, 6), x = nz(-9, 9), b = nz(-10, 10), c = a * x + b;
    return { q: `方程式 ${lin(a, b)} = ${fmt(c)} を解こう`, choices: numChoices(x, [(c + b) / a, c - b], (n) => "x = " + fmtF(n)),
      exp: `${fmt(b)} を移項 → ${fmt(a)}x = ${fmt(c)} ${b < 0 ? "+ " + Math.abs(b) : M + " " + b} = ${fmt(c - b)}。両辺を ${fmt(a)} でわって x = ${fmt(x)}` };
  },
  "alg:eq:both": () => {
    let a, c; do { a = nz(-6, 7); c = nz(-6, 7); } while (a === c);
    const x = nz(-8, 8), b = nz(-10, 10), d = (a - c) * x + b;
    return { q: `方程式 ${lin(a, b)} = ${lin(c, d)} を解こう`, choices: numChoices(x, [-x + 1], (n) => "x = " + fmtF(n)),
      exp: `x の項を左、数を右に移項：${fmt(a)}x ${c < 0 ? "+ " + Math.abs(c) : M + " " + c}x = ${fmt(d)} ${b < 0 ? "+ " + Math.abs(b) : M + " " + b} → ${fmt(a - c)}x = ${fmt(d - b)} → x = ${fmt(x)}` };
  },
  "alg:eq:paren": () => {
    const k = R(2, 5), x = nz(-6, 6), b = nz(-5, 5), c = k * (x + b);
    return { q: `方程式 ${k}(x ${b < 0 ? M + " " + Math.abs(b) : "+ " + b}) = ${fmt(c)} を解こう`, choices: numChoices(x, [c / k + b, c - b], (n) => "x = " + fmtF(n)),
      exp: `かっこをはずす：${k}x ${k * b < 0 ? M + " " + Math.abs(k * b) : "+ " + k * b} = ${fmt(c)} → ${k}x = ${fmt(c - k * b)} → x = ${fmt(x)}` };
  },
  // ---------- 比例・反比例 ----------
  "alg:prop:prop": () => {
    const a = nz(-6, 6), x1 = nz(-5, 5), y1 = a * x1, x2 = nz(-6, 6);
    const ans = a * x2;
    return { q: `y は x に比例し、x = ${fmt(x1)} のとき y = ${fmt(y1)}。x = ${fmt(x2)} のときの y は？`, choices: numChoices(ans, [x2 / a, -ans]),
      exp: `y = ax に代入して a = ${fmt(y1)} ÷ ${par(x1)} = ${fmt(a)}。y = ${fmt(a)}x に x = ${fmt(x2)} を入れて y = ${fmt(ans)}` };
  },
  "alg:prop:inv": () => {
    const a = pick([6, 12, 18, 24, 36, -12, -24]) , divs = [1, 2, 3, 4, 6].filter((d) => a % d === 0);
    const x1 = pick(divs) * pick([1, -1]), y1 = a / x1;
    const x2 = pick(divs.filter((d) => d !== Math.abs(x1)).concat([Math.abs(x1) === 1 ? 2 : 1])) * pick([1, -1]);
    const ans = a / x2;
    return { q: `y は x に反比例し、x = ${fmt(x1)} のとき y = ${fmt(y1)}。x = ${fmt(x2)} のときの y は？`, choices: numChoices(ans, [y1 * x2, -ans]),
      exp: `反比例は y = a/x。a = x × y = ${fmt(x1)}×${par(y1)} = ${fmt(a)}。y = ${fmt(a)} ÷ ${par(x2)} = ${fmt(ans)}` };
  },
  "alg:prop:which": () => {
    const items = [
      ["1本50円の鉛筆を x 本買ったときの代金 y 円", "比例", "y = 50x の形なので比例。"],
      ["面積 24cm² の長方形の、たて x cm と横 y cm", "反比例", "xy = 24 → y = 24/x の形なので反比例。"],
      ["時速 4km で x 時間歩いたときの道のり y km", "比例", "y = 4x の形なので比例。"],
      ["12km の道のりを時速 x km で進むときにかかる時間 y 時間", "反比例", "y = 12/x の形なので反比例。"],
      ["1日 x ページずつ読むと、200ページの本を読み終えるのにかかる日数 y 日", "反比例", "y = 200/x なので反比例。"],
      ["1辺 x cm の正方形のまわりの長さ y cm", "比例", "y = 4x なので比例。"],
    ];
    const [q, a, e] = pick(items);
    return { q: `「${q}」の関係は？`, choices: [a, a === "比例" ? "反比例" : "比例", "どちらでもない", "両方"], exp: e };
  },

  // ---------- 図形 ----------
  "geo:plane:tri": () => {
    const a = R(25, 90), b = R(20, 160 - a), ans = 180 - a - b;
    return { q: `三角形の2つの角が ${a}° と ${b}° のとき、残りの角は？`, choices: numChoices(ans, [360 - a - b, a + b, 90 - a], (n) => n + "°", true),
      exp: `三角形の内角の和は 180°。180 − ${a} − ${b} = ${ans}°` };
  },
  "geo:plane:ext": () => {
    const a = R(25, 80), b = R(25, 80), ans = a + b;
    return { q: `三角形の2つの内角が ${a}° と ${b}° のとき、残りの角のとなりにできる外角は？`, choices: numChoices(ans, [180 - a - b, 180 - a, 180 - b], (n) => n + "°", true),
      exp: `外角 = となりにない2つの内角の和。${a} + ${b} = ${ans}°` };
  },
  "geo:ougi:arc": () => {
    const [r, t] = ougiPair();
    const c = (2 * r * t) / 360;
    return { q: `半径 ${r}cm、中心角 ${t}° のおうぎ形の弧の長さは？`, choices: piChoices(c, [(r * r * t) / 360, 2 * r, c * 2], "cm"),
      exp: `弧の長さ = 2π × 半径 × 中心角/360 = 2π×${r}×${t}/360 = ${piStr(c)}cm` };
  },
  "geo:ougi:area": () => {
    const [r, t] = ougiPair();
    const c = (r * r * t) / 360;
    return { q: `半径 ${r}cm、中心角 ${t}° のおうぎ形の面積は？`, choices: piChoices(c, [(2 * r * t) / 360, r * r, c * 2], "cm²"),
      exp: `面積 = π × 半径² × 中心角/360 = π×${r * r}×${t}/360 = ${piStr(c)}cm²` };
  },
  "geo:ougi:circle": () => {
    const r = R(2, 10), t = R(0, 1);
    return t
      ? { q: `半径 ${r}cm の円の面積は？`, choices: piChoices(r * r, [2 * r, r * 2 * 2, r], "cm²"), exp: `円の面積 = π × 半径² = π×${r}×${r} = ${r * r}π cm²` }
      : { q: `半径 ${r}cm の円の周の長さは？`, choices: piChoices(2 * r, [r * r, r, 4 * r], "cm"), exp: `円周 = 2π × 半径 = 2π×${r} = ${2 * r}π cm` };
  },
  "geo:ougi:angle": () => {
    const [r, t] = ougiPair();
    const c = (2 * r * t) / 360;
    return { q: `半径 ${r}cm、弧の長さ ${piStr(c)}cm のおうぎ形の中心角は？`, choices: numChoices(t, [t / 2, t * 2, 360 - t], (n) => n + "°", true),
      exp: `中心角 = 360 × 弧の長さ ÷ 円周 = 360 × ${piStr(c)} ÷ ${2 * r}π = ${t}°` };
  },
  "geo:solid:prism": () => {
    const a = R(2, 8), b = R(2, 8), h = R(2, 10), t = R(0, 1);
    if (t) { const v = a * b * h; return { q: `たて ${a}cm、横 ${b}cm、高さ ${h}cm の直方体の体積は？`, choices: numChoices(v, [a * b + h, 2 * (a * b + b * h + a * h)], (n) => n + "cm³", true), exp: `体積 = 底面積 × 高さ = ${a}×${b}×${h} = ${v}cm³` }; }
    const v = (a * b * h) / 2;
    if (!Number.isInteger(v)) return GENS["geo:solid:prism"]();
    return { q: `底面が、底辺 ${a}cm・高さ ${b}cm の三角形で、高さが ${h}cm の三角柱の体積は？`, choices: numChoices(v, [a * b * h, v / 3], (n) => n + "cm³", true), exp: `底面積 = ${a}×${b}÷2 = ${(a * b) / 2}cm²。体積 = ${(a * b) / 2}×${h} = ${v}cm³` };
  },
  "geo:solid:cyl": () => {
    const r = R(2, 6), h = R(2, 10);
    const c = r * r * h;
    return { q: `底面の半径 ${r}cm、高さ ${h}cm の円柱の体積は？`, choices: piChoices(c, [c / 3, 2 * r * h, r * h], "cm³"), exp: `円柱の体積 = π × 半径² × 高さ = π×${r * r}×${h} = ${c}π cm³` };
  },
  "geo:solid:cone": () => {
    const r = R(2, 6); let h = pick([3, 6, 9, 12]);
    const c = (r * r * h) / 3;
    return { q: `底面の半径 ${r}cm、高さ ${h}cm の円錐の体積は？`, choices: piChoices(c, [r * r * h, c * 2, r * h], "cm³"), exp: `円錐の体積 = 1/3 × π × 半径² × 高さ = 1/3×π×${r * r}×${h} = ${c}π cm³（円柱の1/3）` };
  },

  // ---------- 化学の計算 ----------
  "chem:matter:density": () => {
    const d = pick([0.9, 1.2, 2.7, 7.9, 8.9, 10.5, 1.5, 2.5]), v = pick([2, 4, 5, 10, 20]);
    const m = Math.round(d * v * 10) / 10;
    const opts = [d, Math.round((v / m) * 100) / 100, Math.round(m * v), Math.round((d + 1) * 10) / 10, Math.round((d * 2) * 10) / 10];
    return { q: `体積 ${v}cm³、質量 ${m}g の物質の密度は？`, choices: uniq4(d + " g/cm³", opts.slice(1).map((o) => o + " g/cm³").concat(["0.5 g/cm³", "3 g/cm³"])),
      exp: `密度 = 質量 ÷ 体積 = ${m} ÷ ${v} = ${d} g/cm³` };
  },
  "chem:sol:pct": () => {
    const combos = [[10, 90], [20, 80], [5, 95], [25, 75], [15, 85], [30, 120], [20, 180], [40, 160], [10, 40], [50, 150]];
    const [s, w] = pick(combos), ans = (s / (s + w)) * 100;
    const wrongs = [Math.round((s / w) * 1000) / 10, s, Math.round(ans * 2)].filter((x) => x !== ans);
    return { q: `水 ${w}g に食塩 ${s}g をとかした食塩水の質量パーセント濃度は？`, choices: uniq4(fmtF(ans) + "%", wrongs.map((x) => fmtF(x) + "%").concat([ans + 5, ans - 5, ans + 10].map((x) => fmtF(x) + "%"))),
      exp: `濃度 = 溶質 ÷ 溶液全体 × 100 = ${s} ÷ (${s}+${w}) × 100 = ${fmtF(ans)}%。分母は「水だけ」ではなく「食塩水全体」！` };
  },
};

function fmtF(n) { return Number.isInteger(n) ? fmt(n) : fmt(Math.round(n * 10) / 10); }
function uniq4(ans, wrongs) {
  const set = new Set([ans]);
  for (const w of wrongs) { if (set.size >= 4) break; set.add(w); }
  return [...set];
}
function ougiPair() {
  const opts = [];
  for (const r of [3, 4, 6, 8, 9, 10, 12]) for (const t of [30, 45, 60, 90, 120, 135, 150, 240, 270])
    if (Number.isInteger((2 * r * t) / 360) && Number.isInteger((r * r * t) / 360)) opts.push([r, t]);
  return pick(opts);
}
function piStr(c) { return (c === 1 ? "" : fmtF(c)) + "π"; }
function piChoices(c, extra, unit) {
  const set = new Set([c]);
  for (const e of extra.concat([c + 1, c * 2, c + 2])) { if (set.size >= 4) break; if (e > 0) set.add(e); }
  return [...set].map((x) => piStr(x) + " " + unit);
}

// 単元ごとの生成器一覧
const GEN_BY_UNIT = {};
for (const k of Object.keys(GENS)) {
  const [s, u] = k.split(":");
  (GEN_BY_UNIT[s + ":" + u] ||= []).push(k);
}
