// ===== iPad・iPhone の記録を自動で同期 =====
// 各端末は「自分の記録」だけを書きこみ、ほかの端末の記録は読むだけ。
// → 機内でためた記録も、ネットにつながったときに自動で送られ、取り合いにならない。
(function () {
  const cfg = window.FIREBASE_CONFIG;
  const DEV_KEY = "benkyo_device";
  let devId = localStorage.getItem(DEV_KEY);
  if (!devId) { devId = "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); localStorage.setItem(DEV_KEY, devId); }
  const ua = navigator.userAgent;
  const devName = /iPad|Macintosh/.test(ua) && "ontouchend" in document ? "iPad" : /iPhone/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : "パソコン";

  const state = { ready: false, user: null, lastSync: 0, status: "off", err: "" };
  let ref = null, timer = null;

  const Sync = {
    devId, devName,
    pushScratch(list) {
      if (!state.user || !navigator.onLine) return;
      firebase.database().ref("users/" + state.user.uid + "/scratch/" + devId).set(list).catch(() => {});
    },
    async fetchScratch() {
      if (!state.user || !navigator.onLine) return [];
      const snap = await firebase.database().ref("users/" + state.user.uid + "/scratch").once("value");
      const out = [];
      snap.forEach((ch) => { if (ch.key !== devId) (ch.val() || []).forEach((x) => out.push(x)); });
      return out;
    },
    push() {
      if (!state.user || !ref) return;
      clearTimeout(timer);
      timer = setTimeout(doPush, 800);
    },
    chip() {
      if (!cfg) return "";
      if (!state.user) return `<div class="sync off" onclick="settings()">☁️ ログインすると iPad と iPhone で記録が共有されます</div>`;
      const t = state.lastSync ? new Date(state.lastSync).toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" }) : "";
      return navigator.onLine
        ? `<div class="sync on">☁️ 同期中${t ? "（" + t + "）" : ""}</div>`
        : `<div class="sync off">✈️ オフライン：記録はこの端末にためて、ネットにつながったら自動で送ります</div>`;
    },
    renderAccount(el) {
      if (!el) return;
      if (!cfg) { el.innerHTML = `<h3>記録の同期</h3><p class="note">準備中です。</p>`; return; }
      if (!state.ready) { el.innerHTML = `<h3>記録の同期</h3><p class="note">${navigator.onLine ? "確認中…" : "オフラインのため、ネットにつながってから設定できます。"}</p>`; return; }
      if (state.user) {
        const others = Object.values(OTHERS).map((o) => o._name || "端末").join("・");
        el.innerHTML = `<h3>記録の同期 ✅</h3>
          <p class="note">ログイン中：<b>${state.user.email}</b><br>この端末：${devName}<br>${others ? "つながっている端末：" + others : "ほかの端末はまだありません。iPhoneでも同じメールアドレスでログインしてください。"}</p>
          <button class="big ghostbtn" id="logout">ログアウト</button>`;
        el.querySelector("#logout").onclick = () => { if (confirm("ログアウトしますか？（この端末の記録は残ります）")) firebase.auth().signOut(); };
        return;
      }
      el.innerHTML = `<h3>記録の同期</h3>
        <p class="note">iPad と iPhone で同じメールアドレスとパスワードでログインすると、記録が自動で共有されます。<br>はじめての端末は「アカウントを作る」、2台目からは「ログイン」を押してください。</p>
        <input class="inp" id="em" type="email" placeholder="メールアドレス" autocomplete="username">
        <input class="inp" id="pw" type="password" placeholder="パスワード（6文字以上）" autocomplete="current-password">
        <button class="big" id="login">ログイン</button>
        <button class="big ghostbtn" id="signup">アカウントを作る（はじめての1台目）</button>
        <div class="msgbox" id="am"></div>`;
      const em = el.querySelector("#em"), pw = el.querySelector("#pw"), am = el.querySelector("#am");
      const go = (fn) => async () => {
        am.textContent = "少しお待ちください…";
        try { await fn(em.value.trim(), pw.value); am.textContent = ""; }
        catch (e) { am.textContent = errMsg(e); }
      };
      el.querySelector("#login").onclick = go((a, b) => firebase.auth().signInWithEmailAndPassword(a, b));
      el.querySelector("#signup").onclick = go((a, b) => firebase.auth().createUserWithEmailAndPassword(a, b));
    },
  };
  window.Sync = Sync;

  function errMsg(e) {
    const c = (e && e.code) || "";
    if (c.includes("invalid-email")) return "メールアドレスの形が正しくありません。";
    if (c.includes("weak-password")) return "パスワードは6文字以上にしてください。";
    if (c.includes("email-already-in-use")) return "このメールアドレスはもう登録されています。「ログイン」を押してください。";
    if (c.includes("invalid-credential") || c.includes("wrong-password") || c.includes("user-not-found")) return "メールアドレスかパスワードがちがいます。";
    if (c.includes("network")) return "ネットにつながっていません。";
    return "うまくいきませんでした（" + c + "）";
  }

  function doPush() {
    if (!ref || !navigator.onLine) return;
    ref.child(devId).set({ name: devName, updated: Date.now(), data: JSON.stringify(DB) })
      .then(() => { state.lastSync = Date.now(); })
      .catch((e) => { state.err = String(e); });
  }

  if (!cfg) return;
  firebase.initializeApp(cfg);
  firebase.auth().onAuthStateChanged((user) => {
    state.ready = true; state.user = user;
    if (ref) { ref.off(); ref = null; }
    if (user) {
      ref = firebase.database().ref("users/" + user.uid + "/devices");
      ref.on("value", (snap) => {
        const o = {};
        snap.forEach((ch) => {
          if (ch.key === devId) return;
          try { const d = JSON.parse(ch.val().data); d._name = ch.val().name; o[ch.key] = d; } catch {}
        });
        setOthers(o);
        state.lastSync = Date.now();
        onRemoteUpdate();
      });
      doPush();
      Sync.pushScratch(loadScratch());
    }
    if (SCREEN === "settings") Sync.renderAccount(document.querySelector("#acct"));
    else onRemoteUpdate();
  });
  window.addEventListener("online", () => { doPush(); onRemoteUpdate(); });
  window.addEventListener("offline", onRemoteUpdate);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") doPush(); });
})();
