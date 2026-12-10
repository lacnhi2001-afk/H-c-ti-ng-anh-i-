/* Học tiếng Anh: lịch tuần, sổ lỗi sai, cụm từ, điểm test, tiến độ.
   Dữ liệu lưu trong trình duyệt của máy (localStorage), không gửi đi đâu. Dùng tab Cài đặt để sao lưu. */
(function () {
  "use strict";

  var DAY = 864e5;
  var KEY = "hoc-tieng-anh-v1";
  var SK = Plan.SK;
  var WD = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
  var WD_FULL = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"];
  var ERR_SKILLS = ["Ngữ pháp", "Từ vựng", "Phát âm", "Nghe", "Nói", "Đọc", "Viết", "Tiếng Đức"];
  var DAY_ERR = { listen: "Nghe", speak: "Nói", read: "Đọc", write: "Viết", german: "Tiếng Đức" };
  var INTERVALS = [1, 2, 4, 8, 16, 32]; /* số ngày tới lần ôn kế tiếp theo từng hộp (Leitner) */
  var SCORE_SK = [["listen", "Listening"], ["read", "Reading"], ["write", "Writing"], ["speak", "Speaking"]];
  var SHAPES = ["circle", "square", "diamond", "triangle"];
  var TABS = ["lich", "loi", "cum", "tien-do", "cai-dat"];
  /* Quy đổi số câu đúng (trên 40) sang band, bảng Academic, chỉ mang tính gần đúng */
  var BAND_L = [[39, 9], [37, 8.5], [35, 8], [32, 7.5], [30, 7], [26, 6.5], [23, 6], [18, 5.5], [16, 5], [13, 4.5], [11, 4], [8, 3.5], [6, 3], [4, 2.5], [0, 2]];
  var BAND_R = [[39, 9], [37, 8.5], [35, 8], [33, 7.5], [30, 7], [27, 6.5], [23, 6], [19, 5.5], [15, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [0, 2]];

  var $view = document.getElementById("view");
  var storageOK = true;

  /* ---------- dữ liệu ---------- */
  function blank() {
    return { v: 1, start: Plan.DEFAULT_START, ticks: {}, notes: {}, errors: [], cards: [], scores: [], theme: "auto", lastBackup: 0 };
  }
  function fill(o) {
    var b = blank();
    Object.keys(b).forEach(function (k) { if (o[k] === undefined || o[k] === null) o[k] = b[k]; });
    return o;
  }
  function load() {
    var raw = null;
    try {
      raw = localStorage.getItem(KEY);
      if (raw) return fill(JSON.parse(raw));
    } catch (e) {
      storageOK = false;
      /* Dữ liệu hỏng: giữ lại bản gốc ở khóa khác để không bị ghi đè */
      try { if (raw) localStorage.setItem(KEY + "-loi", raw); } catch (e2) { /* bỏ qua */ }
    }
    return blank();
  }
  var S = load();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); storageOK = true; } catch (e) { storageOK = false; }
  }

  /* ---------- ngày tháng (dùng nửa đêm UTC cho ngày địa phương để cộng trừ ngày không lệch) ---------- */
  function p2(n) { return (n < 10 ? "0" : "") + n; }
  function ymd(t) { var d = new Date(t); return d.getUTCFullYear() + "-" + p2(d.getUTCMonth() + 1) + "-" + p2(d.getUTCDate()); }
  function parse(k) { var a = String(k).split("-"); return Date.UTC(+a[0], +a[1] - 1, +a[2]); }
  function todayT() { var n = new Date(); return Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()); }
  function mondayOf(t) { var d = new Date(t); return t - ((d.getUTCDay() + 6) % 7) * DAY; }
  function startT() { return mondayOf(parse(S.start)); }
  function weekNo(mon) { return Math.round((mon - startT()) / (7 * DAY)) + 1; }
  function dm(t) { var d = new Date(t); return p2(d.getUTCDate()) + "/" + p2(d.getUTCMonth() + 1); }
  function dmKey(k) { var t = parse(k); return dm(t) + "/" + new Date(t).getUTCFullYear(); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  /* ---------- trạng thái giao diện ---------- */
  var ui = {
    tab: "lich", weekMon: 0, sel: 0,
    errFilter: "all", errEdit: null, confirm: null,
    cardQ: "", cardMulti: false, review: null,
    importPending: null,
    draft: {
      err: { skill: "Ngữ pháp", wrong: "", right: "", note: "" },
      card: { front: "", back: "", src: "", multi: "" },
      score: { skill: "listen", value: "", date: "", src: "", note: "" }
    }
  };
  function initWeek() {
    var td = todayT(), st = startT();
    ui.weekMon = Math.max(mondayOf(td), st);
    var i = Math.round((td - ui.weekMon) / DAY);
    ui.sel = i >= 0 && i < 7 ? i : 0;
  }
  initWeek();

  /* ---------- kế hoạch theo ngày ---------- */
  function planFor(t) {
    if (t < startT()) return null;
    var wd = (new Date(t).getUTCDay() + 6) % 7;
    return Plan.plan(wd, weekNo(mondayOf(t)));
  }
  function req(p) { return p.blocks.filter(function (b) { return !b.opt; }); }
  function doneOf(t, p) {
    var k = ymd(t);
    return req(p).filter(function (b) { return S.ticks[k + "|" + b.id]; }).length;
  }
  function streak() {
    var td = todayT(), st = startT(), n = 0;
    for (var t = td; t >= st; t -= DAY) {
      var p = planFor(t), r = req(p);
      if (!r.length) continue;
      if (doneOf(t, p) > 0) n++;
      else if (t === td) continue;
      else break;
    }
    return n;
  }
  function sessionStats() {
    var res = {};
    ["listen", "speak", "read", "write", "german"].forEach(function (k) { res[k] = { tot: 0, done: 0 }; });
    var td = todayT();
    for (var t = startT(); t <= td; t += DAY) {
      var p = planFor(t), r = req(p);
      if (!r.length || !res[p.sk]) continue;
      var dn = doneOf(t, p);
      if (t === td && dn < r.length) continue; /* hôm nay chưa xong thì chưa tính là lỡ */
      res[p.sk].tot++;
      if (dn === r.length) res[p.sk].done++;
    }
    return res;
  }

  /* ---------- tiện ích giao diện ---------- */
  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("on"); }, 2200);
  }
  function applyTheme() {
    var r = document.documentElement;
    if (S.theme === "light" || S.theme === "dark") r.setAttribute("data-theme", S.theme); else r.removeAttribute("data-theme");
    var dark = S.theme === "dark" || (S.theme === "auto" && window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute("content", dark ? "#0e1525" : "#eef1f6");
  }
  function bandOf(skill, raw) {
    var tb = skill === "listen" ? BAND_L : BAND_R;
    for (var i = 0; i < tb.length; i++) if (raw >= tb[i][0]) return tb[i][1];
    return 2;
  }
  function fmtBand(b) { return Number(b).toFixed(1); }
  function scoreText(s) {
    if (s.skill === "listen" || s.skill === "read") return s.value + "/40 · band " + fmtBand(s.band);
    return "band " + fmtBand(s.band);
  }
  function skillName(k) { for (var i = 0; i < SCORE_SK.length; i++) if (SCORE_SK[i][0] === k) return SCORE_SK[i][1]; return k; }
  function dtime(ms) { var d = new Date(ms); return p2(d.getDate()) + "/" + p2(d.getMonth() + 1) + "/" + d.getFullYear(); }
  var CHECK = '<svg viewBox="0 0 14 14" fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 7.5l3 3 6-7"/></svg>';

  /* ---------- tab Lịch ---------- */
  function viewLich() {
    var week = weekNo(ui.weekMon), today = todayT(), days = [], tot = 0, done = 0, i;
    for (i = 0; i < 7; i++) {
      var t = ui.weekMon + i * DAY, p = Plan.plan(i, week), k = ymd(t), r = req(p);
      var dn = r.filter(function (b) { return S.ticks[k + "|" + b.id]; }).length;
      tot += r.length; done += dn;
      days.push({ i: i, t: t, k: k, p: p, req: r.length, done: dn });
    }
    var pct = tot ? Math.round(done * 100 / tot) : 0, st = streak();
    var h = "";

    h += '<div class="head"><div><p class="eyebrow">' + dm(ui.weekMon) + " - " + dm(ui.weekMon + 6 * DAY) + " · " + Plan.phase(week) + "</p><h1>Tuần " + week + "</h1>";
    h += '<p class="streak">' + (st > 0 ? "Chuỗi học <b>" + st + "</b> ngày liên tiếp" : "Tick mục đầu tiên để bắt đầu chuỗi ngày học") + "</p></div>";
    h += '<div class="nav"><button id="b-prev" data-act="prev" aria-label="Tuần trước"' + (week <= 1 ? " disabled" : "") + ">‹</button>";
    h += '<button id="b-today" data-act="today">Hôm nay</button>';
    h += '<button id="b-next" data-act="next" aria-label="Tuần sau">›</button></div></div>';

    if (today < startT()) {
      h += '<div class="banner">Chưa tới ngày bắt đầu (' + dm(startT()) + "). Bạn vẫn xem trước được lịch. Đổi ngày bắt đầu ở Cài đặt.</div>";
    }
    var backupAge = S.lastBackup ? (Date.now() - S.lastBackup) / DAY : Infinity;
    if (Object.keys(S.ticks).length + S.errors.length + S.cards.length >= 15 && backupAge > 14) {
      h += '<div class="banner">Bạn chưa sao lưu từ lâu. Vào <a href="#cai-dat">Cài đặt</a> tải file sao lưu để không mất dữ liệu khi đổi máy.</div>';
    }

    h += '<div class="meter"><div class="meter-top"><span>Tiến độ tuần</span><span><b>' + done + "/" + tot + '</b> mục</span></div>';
    h += '<div class="bar" role="progressbar" aria-label="Tiến độ tuần" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><i style="width:' + pct + '%"></i></div></div>';

    h += '<div class="strip">';
    days.forEach(function (d) {
      var sk = SK[d.p.sk], frac = d.req ? Math.round(d.done * 100 / d.req) : 0;
      h += '<button id="day' + d.i + '" class="day' + (d.t === today ? " today" : "") + '" style="--c:var(' + sk.c + ')" data-act="day" data-i="' + d.i + '" aria-pressed="' + (d.i === ui.sel) + '" aria-label="' + WD_FULL[d.i] + " " + dm(d.t) + ", " + sk.name + '">';
      h += '<span class="wd">' + WD[d.i] + '</span><span class="dn">' + p2(new Date(d.t).getUTCDate()) + '</span><span class="tg">' + sk.tag + "</span>";
      h += '<span class="mini"><i style="width:' + frac + '%"></i></span></button>';
    });
    h += "</div>";

    var d0 = days[ui.sel], sk0 = SK[d0.p.sk], nm = new Date().getHours() * 60 + new Date().getMinutes();
    h += '<section class="panel" style="--c:var(' + sk0.c + ')"><div class="ph"><span class="when">' + WD_FULL[ui.sel] + " · " + dm(d0.t) + (d0.t === today ? " · hôm nay" : "") + "</span>";
    h += "<h2>" + sk0.name + "</h2><p>" + esc(d0.p.sub) + "</p></div>";
    h += '<ul class="rows">';
    d0.p.blocks.forEach(function (b) {
      var key = d0.k + "|" + b.id, on = !!S.ticks[key];
      var isNow = d0.t === today && b.s && nm >= toMin(b.s) && nm < toMin(b.e);
      h += '<li class="row' + (on ? " done" : "") + (isNow ? " now" : "") + '"><label>';
      h += b.s ? '<span class="time">' + b.s + "<small>" + b.e + "</small></span>" : '<span class="time opt">tùy chọn</span>';
      h += '<input type="checkbox" id="t-' + key + '" data-tick="' + key + '"' + (on ? " checked" : "") + ">";
      h += '<span class="box" aria-hidden="true">' + CHECK + "</span>";
      h += '<span class="txt"><b>' + esc(b.t) + "</b><span>" + esc(b.d) + "</span></span></label></li>";
    });
    h += "</ul></section>";

    h += '<section class="card"><div class="field"><label for="dayNote">Ghi chú ngày này</label>';
    h += '<textarea id="dayNote" data-note="' + d0.k + '" rows="3" placeholder="Hôm nay học được gì, chỗ nào còn vướng...">' + esc(S.notes[d0.k] || "") + "</textarea></div>";
    h += '<div class="btns"><button class="btn ghost small" data-act="go-err" data-skill="' + esc(DAY_ERR[d0.p.sk] || "") + '">Ghi một lỗi sai</button></div></section>';

    h += '<div class="legend">';
    ["listen", "speak", "read", "write", "german"].forEach(function (s) { h += '<span><i style="background:var(' + SK[s].c + ')"></i>' + SK[s].name + "</span>"; });
    h += "</div>";
    return h;
  }
  function toMin(s) { var a = s.split(":"); return +a[0] * 60 + +a[1]; }

  /* ---------- tab Lỗi sai ---------- */
  function viewLoi() {
    var d = ui.draft.err, editing = ui.errEdit;
    var list = S.errors.slice().sort(function (a, b) { return ((b.count || 1) - (a.count || 1)) || ((b.last || b.created || 0) - (a.last || a.created || 0)); });
    var hot = S.errors.filter(function (e) { return (e.count || 1) >= 3; }).length;
    if (ui.errFilter === "hot") list = list.filter(function (e) { return (e.count || 1) >= 3; });

    var h = '<div class="pagehead"><h1>Sổ lỗi sai</h1><p class="sub">Ghi lỗi của mình cùng câu đúng. Lỗi nào mắc lại 3 lần thì lên đầu danh sách và được đánh dấu ưu tiên.</p></div>';
    h += '<form class="card" data-form="err" novalidate><h2>' + (editing ? "Sửa lỗi" : "Thêm lỗi") + "</h2>";
    h += '<div class="field"><label for="eSkill">Loại lỗi</label><select id="eSkill" data-d="err.skill">';
    ERR_SKILLS.forEach(function (s) { h += '<option' + (s === d.skill ? " selected" : "") + ">" + esc(s) + "</option>"; });
    h += "</select></div>";
    h += '<div class="field"><label for="eWrong">Câu sai hoặc chỗ vướng</label><textarea id="eWrong" data-d="err.wrong" rows="2" placeholder="I am agree with this idea.">' + esc(d.wrong) + "</textarea></div>";
    h += '<div class="field"><label for="eRight">Câu đúng</label><textarea id="eRight" data-d="err.right" rows="2" placeholder="I agree with this idea.">' + esc(d.right) + "</textarea></div>";
    h += '<div class="field"><label for="eNote">Ghi chú (tùy chọn)</label><input type="text" id="eNote" data-d="err.note" value="' + esc(d.note) + '" placeholder="agree là động từ, không đi với be"></div>';
    h += '<div class="btns"><button type="submit" class="btn">' + (editing ? "Lưu thay đổi" : "Thêm vào sổ") + "</button>";
    if (editing) h += '<button type="button" class="btn ghost" data-act="err-cancel">Hủy</button>';
    h += "</div></form>";

    h += '<div class="chips" role="group" aria-label="Lọc lỗi"><button class="chip" data-act="err-filter" data-v="all" aria-pressed="' + (ui.errFilter === "all") + '">Tất cả (' + S.errors.length + ")</button>";
    h += '<button class="chip" data-act="err-filter" data-v="hot" aria-pressed="' + (ui.errFilter === "hot") + '">Ưu tiên (' + hot + ")</button></div>";

    if (!list.length) {
      h += '<div class="banner">' + (S.errors.length ? "Chưa có lỗi nào mắc từ 3 lần trở lên." : "Chưa có lỗi nào. Sau mỗi buổi chữa bài, ghi vào đây vài lỗi đáng nhớ nhất.") + "</div>";
      return h;
    }
    h += '<ul class="list">';
    list.forEach(function (e) {
      var c = e.count || 1;
      h += '<li class="item"><div class="top2"><span class="tag">' + esc(e.skill || "") + "</span>";
      if (c >= 3) h += '<span class="tag hot">Ưu tiên</span>';
      h += '<span class="count">Mắc ' + c + " lần</span><span>" + (e.created ? dtime(e.created) : "") + "</span></div>";
      if (e.wrong) h += '<div class="wrong">' + esc(e.wrong) + "</div>";
      h += '<div class="right">' + esc(e.right) + "</div>";
      if (e.note) h += '<div class="note">' + esc(e.note) + "</div>";
      h += '<div class="acts"><button class="btn ghost small" data-act="err-again" data-id="' + e.id + '">Mắc lại +1</button>';
      h += '<button class="btn ghost small" data-act="err-edit" data-id="' + e.id + '">Sửa</button>';
      h += '<button class="btn ' + (ui.confirm === "e" + e.id ? "danger " : "ghost ") + 'small" data-act="err-del" data-id="' + e.id + '">' + (ui.confirm === "e" + e.id ? "Xóa thật?" : "Xóa") + "</button></div></li>";
    });
    h += "</ul>";
    return h;
  }

  /* ---------- tab Cụm từ ---------- */
  function dueCards() {
    var today = ymd(todayT());
    return S.cards.filter(function (c) { return (c.due || today) <= today; }).sort(function (a, b) { return (a.due || "").localeCompare(b.due || "") || ((a.created || 0) - (b.created || 0)); });
  }
  function viewCum() {
    if (ui.review) return viewReview();
    var d = ui.draft.card, due = dueCards(), q = ui.cardQ.trim().toLowerCase();
    var list = S.cards.slice().sort(function (a, b) { return (b.created || 0) - (a.created || 0); });
    if (q) list = list.filter(function (c) { return ((c.front || "") + " " + (c.back || "")).toLowerCase().indexOf(q) >= 0; });

    var h = '<div class="pagehead"><h1>Cụm từ</h1><p class="sub">Học cả cụm, không học từ lẻ. App nhắc ôn đúng lúc bạn sắp quên: nhớ thì lần ôn sau cách xa hơn, quên thì ôn lại vào hôm sau.</p></div>';
    h += '<section class="card"><div><h2>' + (due.length ? "Hôm nay cần ôn " + due.length + " thẻ" : "Hôm nay không có thẻ nào cần ôn") + "</h2>";
    h += '<p class="sub">' + (S.cards.length ? "Tổng cộng " + S.cards.length + " cụm, " + S.cards.filter(function (c) { return (c.box || 0) >= 4; }).length + " cụm đã thuộc." : "Thêm vài cụm bên dưới để bắt đầu.") + "</p></div>";
    h += '<div class="btns"><button class="btn" data-act="review-start"' + (due.length ? "" : " disabled") + ">Bắt đầu ôn</button></div></section>";

    h += '<form class="card" data-form="card" novalidate><h2>Thêm cụm</h2>';
    h += '<div class="chips" role="group" aria-label="Cách thêm"><button type="button" class="chip" data-act="card-multi" data-v="0" aria-pressed="' + !ui.cardMulti + '">Một cụm</button><button type="button" class="chip" data-act="card-multi" data-v="1" aria-pressed="' + ui.cardMulti + '">Nhiều dòng</button></div>';
    if (ui.cardMulti) {
      h += '<div class="field"><label for="cMulti">Mỗi dòng một cụm</label><textarea id="cMulti" data-d="card.multi" rows="6" placeholder="make a compelling case for :: đưa ra lập luận thuyết phục cho\nbring something to the table :: đóng góp giá trị">' + esc(d.multi) + "</textarea></div>";
      h += '<p class="muted" style="margin:0;font-size:13px">Ngăn cách cụm tiếng Anh và nghĩa hoặc ví dụ bằng dấu hai chấm kép ::</p>';
    } else {
      h += '<div class="field"><label for="cFront">Cụm tiếng Anh</label><input type="text" id="cFront" data-d="card.front" value="' + esc(d.front) + '" placeholder="make a compelling case for" autocapitalize="none"></div>';
      h += '<div class="field"><label for="cBack">Nghĩa hoặc câu ví dụ</label><textarea id="cBack" data-d="card.back" rows="2" placeholder="đưa ra lập luận thuyết phục cho...">' + esc(d.back) + "</textarea></div>";
      h += '<div class="field"><label for="cSrc">Nguồn (tùy chọn)</label><input type="text" id="cSrc" data-d="card.src" value="' + esc(d.src) + '" placeholder="Cambridge 6 · Test 1 · Reading"></div>';
    }
    h += '<div class="btns"><button type="submit" class="btn">Thêm</button></div></form>';

    if (S.cards.length) {
      h += '<div class="field"><label for="cSearch">Tìm trong ' + S.cards.length + " cụm</label>";
      h += '<input type="search" id="cSearch" data-d="cardQ" value="' + esc(ui.cardQ) + '" placeholder="Gõ để lọc"></div>';
      if (!list.length) h += '<div class="banner">Không có cụm nào khớp.</div>';
      h += '<ul class="list">';
      list.forEach(function (c) {
        var today = ymd(todayT()), isDue = (c.due || today) <= today;
        h += '<li class="item"><div class="top2"><span class="tag">Hộp ' + ((c.box || 0) + 1) + "/6</span><span>" + (isDue ? "Cần ôn hôm nay" : "Ôn lại " + dmKey(c.due)) + "</span></div>";
        h += "<div><b>" + esc(c.front) + "</b></div>";
        if (c.back) h += '<div class="note">' + esc(c.back) + "</div>";
        if (c.src) h += '<div class="note">' + esc(c.src) + "</div>";
        h += '<div class="acts"><button class="btn ' + (ui.confirm === "c" + c.id ? "danger " : "ghost ") + 'small" data-act="card-del" data-id="' + c.id + '">' + (ui.confirm === "c" + c.id ? "Xóa thật?" : "Xóa") + "</button></div></li>";
      });
      h += "</ul>";
    }
    return h;
  }
  function viewReview() {
    var r = ui.review, card = null;
    while (r.i < r.queue.length) {
      card = S.cards.find(function (c) { return c.id === r.queue[r.i]; });
      if (card) break;
      r.i++;
    }
    if (!card) {
      var h = '<section class="card review"><h2>Xong rồi</h2><p class="sub">Đã ôn ' + r.ok + " thẻ nhớ và " + r.bad + " thẻ chưa nhớ. Thẻ chưa nhớ sẽ quay lại vào ngày mai.</p>";
      h += '<div class="btns"><button class="btn" data-act="review-end">Về danh sách</button></div></section>';
      return h;
    }
    var out = '<section class="card review"><span class="tag">' + (r.i + 1) + " / " + r.queue.length + "</span>";
    out += '<div class="q">' + esc(card.front) + "</div>";
    if (r.show) {
      out += '<div class="a">' + (card.back ? esc(card.back) : "(chưa có nghĩa hoặc ví dụ)") + "</div>";
      if (card.src) out += '<div class="src">' + esc(card.src) + "</div>";
      out += '<div class="btns"><button class="btn ghost" id="ans-bad" data-act="ans" data-ok="0">Chưa nhớ (1)</button><button class="btn" id="ans-ok" data-act="ans" data-ok="1">Nhớ (2)</button></div>';
    } else {
      out += '<p class="sub">Nói thành tiếng cụm này trong một câu của riêng bạn, rồi xem đáp án.</p>';
      out += '<div class="btns"><button class="btn" id="reveal" data-act="reveal">Hiện đáp án (Space)</button></div>';
    }
    out += '<div class="btns"><button class="btn ghost small" data-act="review-end">Dừng ôn</button></div></section>';
    return out;
  }
  function answerCard(id, ok) {
    var c = S.cards.find(function (x) { return x.id === id; });
    if (!c) return;
    if (ok) { c.box = Math.min((c.box || 0) + 1, 5); c.due = ymd(todayT() + INTERVALS[c.box] * DAY); }
    else { c.box = 0; c.due = ymd(todayT() + DAY); }
    c.last = Date.now();
  }

  /* ---------- tab Tiến độ ---------- */
  function viewTienDo() {
    var td = todayT(), st = startT(), stats = sessionStats(), totDone = 0, totAll = 0;
    Object.keys(stats).forEach(function (k) { totDone += stats[k].done; totAll += stats[k].tot; });
    var hot = S.errors.filter(function (e) { return (e.count || 1) >= 3; }).length;

    var h = '<div class="pagehead"><h1>Tiến độ</h1><p class="sub">Tính từ ngày bắt đầu ' + dm(st) + "/" + new Date(st).getUTCFullYear() + ". Một buổi tính là xong khi tick hết các mục bắt buộc của buổi đó.</p></div>";
    h += '<section class="card"><div class="figs"><div class="fig"><b>' + streak() + "</b><span>ngày liên tiếp</span></div>";
    h += '<div class="fig"><b>' + totDone + (totAll ? '<small class="muted" style="font-size:16px">/' + totAll + "</small>" : "") + "</b><span>buổi đã xong</span></div>";
    h += '<div class="fig"><b>' + hot + "</b><span>lỗi đang ưu tiên</span></div></div></section>";

    /* Lưới 12 tuần */
    var firstMon = mondayOf(td) - 11 * 7 * DAY, rowsLbl = "", cells = "", w, d;
    for (d = 0; d < 7; d++) rowsLbl += "<span>" + WD[d] + "</span>";
    for (w = 0; w < 12; w++) {
      for (d = 0; d < 7; d++) {
        var t = firstMon + (w * 7 + d) * DAY, label = dm(t);
        if (t < st || t > td) { cells += '<i class="cell off" title="' + label + '"></i>'; continue; }
        var p = planFor(t), r = req(p);
        if (!r.length) { cells += '<i class="cell rest" title="' + label + ' · nghỉ"></i>'; continue; }
        var dn = doneOf(t, p), f = dn / r.length;
        cells += '<i class="cell" style="--p:' + Math.round(f ? 25 + 70 * f : 0) + '%" title="' + label + " · " + SK[p.sk].name + " · " + dn + "/" + r.length + ' mục"></i>';
      }
    }
    h += '<section class="card"><h2>12 tuần gần nhất</h2><div class="heatwrap"><div class="heatrows" aria-hidden="true">' + rowsLbl + '</div><div class="heat" role="img" aria-label="Lưới các ngày học trong 12 tuần gần nhất, ô đậm là ngày làm xong nhiều mục">' + cells + "</div></div>";
    h += '<p class="muted" style="margin:0;font-size:13px">Ô đậm là ngày làm gần xong hoặc xong hết. Ô viền đứt là ngày chưa tới hoặc trước ngày bắt đầu, ô xám nhạt là ngày nghỉ.</p></section>';

    /* Buổi hoàn thành theo kỹ năng */
    h += '<section class="card"><h2>Buổi hoàn thành theo kỹ năng</h2><div class="bars">';
    ["listen", "speak", "read", "write", "german"].forEach(function (k) {
      var s = stats[k], pc = s.tot ? Math.round(s.done * 100 / s.tot) : 0;
      h += '<div class="brow" style="--c:var(' + SK[k].c + ')"><span>' + SK[k].name + '</span><span class="t" role="img" aria-label="' + s.done + " trên " + s.tot + ' buổi"><i style="width:' + pc + '%"></i></span><span class="n">' + s.done + "/" + s.tot + "</span></div>";
    });
    h += "</div></section>";

    /* Điểm test */
    var sd = ui.draft.score, isRaw = sd.skill === "listen" || sd.skill === "read";
    h += '<section class="card"><h2>Điểm các bài test</h2><p class="sub" style="margin:0">Listening và Reading nhập số câu đúng trên 40, app quy đổi gần đúng sang band (bảng Academic). Writing và Speaking nhập band do Claude hoặc bạn chấm.</p>';
    h += chartBlock();
    h += '<form data-form="score" novalidate style="display:grid;gap:12px"><div class="grid2">';
    h += '<div class="field"><label for="sSkill">Kỹ năng</label><select id="sSkill" data-d="score.skill">';
    SCORE_SK.forEach(function (s) { h += '<option value="' + s[0] + '"' + (s[0] === sd.skill ? " selected" : "") + ">" + s[1] + "</option>"; });
    h += "</select></div>";
    h += '<div class="field"><label for="sValue">' + (isRaw ? "Số câu đúng (0-40)" : "Band (0-9)") + '</label><input type="number" id="sValue" data-d="score.value" inputmode="decimal" min="0" max="' + (isRaw ? 40 : 9) + '" step="' + (isRaw ? 1 : 0.5) + '" value="' + esc(sd.value) + '"></div>';
    h += '<div class="field"><label for="sDate">Ngày làm</label><input type="date" id="sDate" data-d="score.date" value="' + esc(sd.date || ymd(td)) + '"></div>';
    h += '<div class="field"><label for="sSrc">Bài</label><input type="text" id="sSrc" data-d="score.src" value="' + esc(sd.src) + '" placeholder="Cambridge 6 · Test 1"></div></div>';
    h += '<div class="field"><label for="sNote">Ghi chú (tùy chọn)</label><input type="text" id="sNote" data-d="score.note" value="' + esc(sd.note) + '" placeholder="Sai nhiều ở dạng matching"></div>';
    h += '<div class="btns"><button type="submit" class="btn">Lưu điểm</button></div></form>';

    if (S.scores.length) {
      var rows = S.scores.slice().sort(function (a, b) { return (b.date || "").localeCompare(a.date || "") || ((b.created || 0) - (a.created || 0)); });
      h += '<ul class="srows">';
      rows.forEach(function (s) {
        var cf = ui.confirm === "s" + s.id;
        h += '<li class="srow"><div class="sm"><span class="muted num">' + dmKey(s.date) + " · " + esc(skillName(s.skill)) + "</span><b>" + scoreText(s) + "</b>";
        if (s.src) h += '<span class="muted">' + esc(s.src) + "</span>";
        if (s.note) h += '<span class="muted">' + esc(s.note) + "</span>";
        h += '</div><button class="btn ' + (cf ? "danger " : "ghost ") + 'small" data-act="score-del" data-id="' + s.id + '" aria-label="Xóa điểm ngày ' + dmKey(s.date) + '">' + (cf ? "Xóa thật?" : "Xóa") + "</button></li>";
      });
      h += "</ul>";
    }
    h += "</section>";
    return h;
  }

  function marker(shape, x, y, r) {
    if (shape === "square") return '<rect x="' + (x - r) + '" y="' + (y - r) + '" width="' + 2 * r + '" height="' + 2 * r + '" rx="1.5"';
    if (shape === "diamond") return '<polygon points="' + x + "," + (y - r - 1.5) + " " + (x + r + 1.5) + "," + y + " " + x + "," + (y + r + 1.5) + " " + (x - r - 1.5) + "," + y + '"';
    if (shape === "triangle") return '<polygon points="' + x + "," + (y - r - 1.5) + " " + (x + r + 1.5) + "," + (y + r) + " " + (x - r - 1.5) + "," + (y + r) + '"';
    return '<circle cx="' + x + '" cy="' + y + '" r="' + (r + 0.5) + '"';
  }
  function chartBlock() {
    if (!S.scores.length) return '<div class="banner">Chưa có điểm nào. Sau buổi làm test đầu tiên, nhập điểm ở form bên dưới để thấy biểu đồ.</div>';
    var dates = []; S.scores.forEach(function (s) { if (dates.indexOf(s.date) < 0) dates.push(s.date); });
    dates.sort();
    var W = Math.max(300, Math.min(640, ($view.clientWidth || 380) - 34)), H = Math.min(280, Math.round(W * 0.62)), L = 30, R = 18, T = 24, B = 30;
    function X(i) { return dates.length === 1 ? L + (W - L - R) / 2 : L + (W - L - R) * i / (dates.length - 1); }
    function Y(b) { return T + (9 - Math.max(4, Math.min(9, b))) / 5 * (H - T - B); }
    var svg = '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Biểu đồ band theo thời gian cho từng kỹ năng. Bảng điểm chi tiết nằm bên dưới.">';
    var b;
    for (b = 4; b <= 9; b++) svg += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(b) + '" y2="' + Y(b) + '"/><text x="' + (L - 8) + '" y="' + (Y(b) + 4) + '" text-anchor="end">' + b + "</text>";
    svg += '<text x="' + X(0) + '" y="' + (H - 8) + '" text-anchor="' + (dates.length === 1 ? "middle" : "start") + '">' + dmKey(dates[0]) + "</text>";
    if (dates.length > 1) svg += '<text x="' + X(dates.length - 1) + '" y="' + (H - 8) + '" text-anchor="end">' + dmKey(dates[dates.length - 1]) + "</text>";

    var legend = '<div class="legend" style="margin-top:2px">', hits = "";
    SCORE_SK.forEach(function (sk, idx) {
      var pts = S.scores.filter(function (s) { return s.skill === sk[0]; }).sort(function (a, c) { return (a.date || "").localeCompare(c.date || "") || ((a.created || 0) - (c.created || 0)); });
      if (!pts.length) return;
      var col = "style=\"fill:var(--s-" + sk[0] + ")\"", coords = pts.map(function (s) { return [X(dates.indexOf(s.date)), Y(s.band), s]; });
      if (coords.length > 1) svg += '<polyline points="' + coords.map(function (c) { return c[0].toFixed(1) + "," + c[1].toFixed(1); }).join(" ") + '" fill="none" style="stroke:var(--s-' + sk[0] + ')" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
      coords.forEach(function (c) {
        svg += marker(SHAPES[idx], c[0], c[1], 4) + " " + col + ' stroke-width="2" stroke="var(--surface)" paint-order="stroke"/>';
        hits += '<circle class="hit" cx="' + c[0] + '" cy="' + c[1] + '" r="15" data-tip="' + esc(sk[1] + " · " + dmKey(c[2].date) + "|" + scoreText(c[2])) + '"/>';
      });
      var last = coords[coords.length - 1];
      svg += '<text x="' + Math.min(last[0], W - R - 4) + '" y="' + (last[1] - 11) + '" text-anchor="middle" style="fill:var(--ink)" font-weight="600">' + fmtBand(last[2].band) + "</text>";
      legend += '<span><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">' + marker(SHAPES[idx], 6, 6, 3.5) + " " + col + "/></svg>" + sk[1] + " " + fmtBand(last[2].band) + "</span>";
    });
    svg += hits + "</svg>";
    return '<div class="chartbox">' + svg + "</div>" + legend + "</div>";
  }

  /* ---------- tab Cài đặt ---------- */
  function canShareFile() {
    try { return !!(navigator.canShare && navigator.canShare({ files: [new File(["x"], "a.json", { type: "application/json" })] })); } catch (e) { return false; }
  }
  var deferredInstall = null;
  function viewCaiDat() {
    var h = '<div class="pagehead"><h1>Cài đặt</h1><p class="sub">Dữ liệu nằm trong trình duyệt của máy này. Hãy tải file sao lưu định kỳ, nhất là trước khi đổi máy hoặc xóa dữ liệu trình duyệt.</p></div>';
    if (!storageOK) h += '<div class="banner">Trình duyệt đang chặn lưu dữ liệu, nên những gì bạn nhập sẽ mất khi đóng trang. Thử mở app ở cửa sổ thường (không ẩn danh).</div>';

    h += '<section class="card"><div class="setrow"><h3>Ngày bắt đầu tuần 1</h3><div class="field"><label for="setStart">Ngày bắt đầu</label><input type="date" id="setStart" data-set="start" value="' + esc(S.start) + '"></div>';
    h += '<p class="muted" style="margin:0;font-size:13px">App tự lấy thứ 2 của tuần chứa ngày bạn chọn. Hiện là thứ 2, ' + dm(startT()) + "/" + new Date(startT()).getUTCFullYear() + ". Dữ liệu đã tick giữ nguyên theo ngày.</p></div>";

    h += '<div class="setrow"><h3>Giao diện</h3><div class="seg" role="group" aria-label="Giao diện">';
    [["auto", "Theo máy"], ["light", "Sáng"], ["dark", "Tối"]].forEach(function (o) { h += '<button data-act="theme" data-v="' + o[0] + '" aria-pressed="' + (S.theme === o[0]) + '">' + o[1] + "</button>"; });
    h += "</div></div>";

    h += '<div class="setrow"><h3>Sao lưu</h3><p class="muted" style="margin:0;font-size:14px">' + (S.lastBackup ? "Lần sao lưu gần nhất: " + dtime(S.lastBackup) + "." : "Bạn chưa sao lưu lần nào.") + "</p>";
    h += '<div class="btns"><button class="btn" data-act="export">Tải file sao lưu</button>';
    if (canShareFile()) h += '<button class="btn ghost" data-act="share">Chia sẻ file sao lưu</button>';
    h += '<label class="filebtn">Khôi phục từ file<input type="file" id="importFile" accept="application/json,.json"></label></div>';
    if (ui.importPending) {
      var ip = ui.importPending, n = ip.data;
      h += '<div class="banner" style="display:grid;gap:10px"><span>File này có ' + Object.keys(n.ticks).length + " mục đã tick, " + n.errors.length + " lỗi sai, " + n.cards.length + " cụm, " + n.scores.length + " điểm. Gộp sẽ thêm phần chưa có vào dữ liệu hiện tại. Thay thế sẽ xóa dữ liệu hiện tại.</span>";
      h += '<span class="btns"><button class="btn small" data-act="import-merge">Gộp</button><button class="btn danger small" data-act="import-replace">Thay thế</button><button class="btn ghost small" data-act="import-cancel">Hủy</button></span></div>';
    }
    h += "</div>";

    h += '<div class="setrow"><h3>Cài app lên máy</h3>';
    if (deferredInstall) h += '<div class="btns"><button class="btn" data-act="install">Cài app</button></div>';
    h += '<p class="muted" style="margin:0;font-size:14px">Trên iPhone: mở bằng Safari, bấm Chia sẻ rồi chọn Thêm vào MH chính. Trên Android và Chrome máy tính: dùng nút Cài app ở trên hoặc biểu tượng cài đặt trên thanh địa chỉ.</p></div>';

    h += '<div class="setrow"><h3>Xóa dữ liệu</h3><div class="btns"><button class="btn danger" data-act="reset">' + (ui.confirm === "reset" ? "Bấm lần nữa để xóa hết" : "Xóa toàn bộ dữ liệu") + "</button></div></div></section>";
    return h;
  }

  /* ---------- vẽ ---------- */
  var lastTab = null;
  function render() {
    var a = document.activeElement;
    var fid = a && a.id && $view.contains(a) ? a.id : null;
    var sel = a && typeof a.selectionStart === "number" ? [a.selectionStart, a.selectionEnd] : null;
    var sy = window.scrollY, html;
    switch (ui.tab) {
      case "loi": html = viewLoi(); break;
      case "cum": html = viewCum(); break;
      case "tien-do": html = viewTienDo(); break;
      case "cai-dat": html = viewCaiDat(); break;
      default: html = viewLich();
    }
    $view.innerHTML = html;
    var links = document.querySelectorAll(".tabs a");
    for (var i = 0; i < links.length; i++) links[i].setAttribute("aria-current", links[i].getAttribute("data-tab") === ui.tab ? "page" : "false");
    if (lastTab !== ui.tab) { window.scrollTo(0, 0); lastTab = ui.tab; } else { window.scrollTo(0, sy); }
    if (fid) {
      var el = document.getElementById(fid);
      if (el) {
        el.focus({ preventScroll: true });
        if (sel && el.setSelectionRange) { try { el.setSelectionRange(sel[0], sel[1]); } catch (e) { /* một số kiểu input không hỗ trợ */ } }
      }
    }
  }

  function route() {
    var h = (location.hash || "#lich").slice(1);
    var tab = TABS.indexOf(h) >= 0 ? h : "lich";
    if (tab !== ui.tab) { ui.tab = tab; ui.confirm = null; if (tab !== "cum") ui.review = null; }
    render();
  }
  window.addEventListener("hashchange", route);

  /* ---------- sự kiện ---------- */
  var noteTimer = null;
  $view.addEventListener("input", function (e) {
    var t = e.target;
    if (t.id === "dayNote") {
      var k = t.getAttribute("data-note"), v = t.value;
      clearTimeout(noteTimer);
      noteTimer = setTimeout(function () { if (v.trim()) S.notes[k] = v; else delete S.notes[k]; save(); }, 400);
      return;
    }
    var path = t.getAttribute && t.getAttribute("data-d");
    if (!path) return;
    if (path === "cardQ") { ui.cardQ = t.value; render(); return; }
    var p = path.split(".");
    ui.draft[p[0]][p[1]] = t.value;
  });

  $view.addEventListener("change", function (e) {
    var t = e.target;
    if (t.matches && t.matches("input[data-tick]")) {
      var key = t.getAttribute("data-tick");
      if (t.checked) S.ticks[key] = 1; else delete S.ticks[key];
      save(); render(); return;
    }
    if (t.id === "sSkill") { ui.draft.score.skill = t.value; render(); return; }
    if (t.getAttribute && t.getAttribute("data-set") === "start") {
      if (/^\d{4}-\d{2}-\d{2}$/.test(t.value)) { S.start = t.value; save(); initWeek(); toast("Đã đổi ngày bắt đầu"); render(); }
      return;
    }
    if (t.id === "importFile" && t.files && t.files[0]) {
      var rd = new FileReader();
      rd.onload = function () {
        try {
          var o = JSON.parse(String(rd.result));
          var d = sanitize(o && o.data ? o.data : o);
          ui.importPending = { data: d };
        } catch (err) { ui.importPending = null; toast("File này không đọc được"); }
        render();
      };
      rd.readAsText(t.files[0]);
    }
  });

  $view.addEventListener("submit", function (e) {
    e.preventDefault();
    var f = e.target.getAttribute("data-form"), td = todayT();
    if (f === "err") {
      var d = ui.draft.err;
      if (!d.right.trim()) { toast("Nhập câu đúng trước"); return; }
      if (ui.errEdit) {
        var it = S.errors.find(function (x) { return x.id === ui.errEdit; });
        if (it) { it.skill = d.skill; it.wrong = d.wrong.trim(); it.right = d.right.trim(); it.note = d.note.trim(); }
        ui.errEdit = null; toast("Đã lưu thay đổi");
      } else {
        S.errors.push({ id: uid(), skill: d.skill, wrong: d.wrong.trim(), right: d.right.trim(), note: d.note.trim(), created: Date.now(), last: Date.now(), count: 1 });
        toast("Đã thêm vào sổ lỗi sai");
      }
      ui.draft.err = { skill: d.skill, wrong: "", right: "", note: "" };
    } else if (f === "card") {
      var c = ui.draft.card, added = 0;
      if (ui.cardMulti) {
        c.multi.split(/\r?\n/).forEach(function (line) {
          var parts = line.split("::"), front = (parts[0] || "").trim();
          if (!front) return;
          S.cards.push({ id: uid(), front: front, back: parts.slice(1).join("::").trim(), src: "", box: 0, due: ymd(td), created: Date.now() + added });
          added++;
        });
        if (!added) { toast("Chưa có dòng nào để thêm"); return; }
        ui.draft.card.multi = "";
      } else {
        if (!c.front.trim()) { toast("Nhập cụm tiếng Anh trước"); return; }
        S.cards.push({ id: uid(), front: c.front.trim(), back: c.back.trim(), src: c.src.trim(), box: 0, due: ymd(td), created: Date.now() });
        added = 1;
        ui.draft.card.front = ""; ui.draft.card.back = "";
      }
      toast("Đã thêm " + added + " cụm");
    } else if (f === "score") {
      var s = ui.draft.score, v = parseFloat(s.value), raw = s.skill === "listen" || s.skill === "read";
      if (isNaN(v) || v < 0 || v > (raw ? 40 : 9)) { toast(raw ? "Số câu đúng phải từ 0 đến 40" : "Band phải từ 0 đến 9"); return; }
      S.scores.push({ id: uid(), skill: s.skill, value: v, band: raw ? bandOf(s.skill, Math.round(v)) : v, date: s.date || ymd(td), src: s.src.trim(), note: s.note.trim(), created: Date.now() });
      ui.draft.score = { skill: s.skill, value: "", date: "", src: "", note: "" };
      toast("Đã lưu điểm");
    }
    save(); render();
  });

  $view.addEventListener("click", function (e) {
    /* chạm vào điểm trên biểu đồ để xem số (điện thoại không có hover) */
    var hit = e.target.closest && e.target.closest(".hit");
    if (hit) { showTip(hit); return; }
    var btn = e.target.closest && e.target.closest("[data-act]");
    if (!btn || btn.disabled) return;
    var act = btn.getAttribute("data-act"), id = btn.getAttribute("data-id"), v = btn.getAttribute("data-v");
    if (act !== "err-del" && act !== "card-del" && act !== "score-del" && act !== "reset") ui.confirm = null;

    switch (act) {
      case "prev": case "next":
        ui.weekMon = Math.max(startT(), ui.weekMon + (act === "next" ? 7 : -7) * DAY);
        var ti = Math.round((todayT() - ui.weekMon) / DAY);
        ui.sel = ti >= 0 && ti < 7 ? ti : Math.min(ui.sel, 6);
        break;
      case "today": initWeek(); break;
      case "day": ui.sel = +btn.getAttribute("data-i"); break;
      case "go-err":
        if (btn.getAttribute("data-skill")) ui.draft.err.skill = btn.getAttribute("data-skill");
        location.hash = "#loi"; return;
      case "err-filter": ui.errFilter = v; break;
      case "err-again":
        var er = S.errors.find(function (x) { return x.id === id; });
        if (er) { er.count = (er.count || 1) + 1; er.last = Date.now(); save(); toast("Ghi nhận mắc lại lần " + er.count); }
        break;
      case "err-edit":
        var ee = S.errors.find(function (x) { return x.id === id; });
        if (ee) { ui.errEdit = id; ui.draft.err = { skill: ee.skill, wrong: ee.wrong || "", right: ee.right || "", note: ee.note || "" }; }
        render();
        var ef = document.getElementById("eWrong"); if (ef) { ef.focus(); ef.scrollIntoView({ block: "center" }); }
        return;
      case "err-cancel": ui.errEdit = null; ui.draft.err = { skill: ui.draft.err.skill, wrong: "", right: "", note: "" }; break;
      case "err-del": confirmDelete("e" + id, function () { S.errors = S.errors.filter(function (x) { return x.id !== id; }); }); break;
      case "card-del": confirmDelete("c" + id, function () { S.cards = S.cards.filter(function (x) { return x.id !== id; }); }); break;
      case "score-del": confirmDelete("s" + id, function () { S.scores = S.scores.filter(function (x) { return x.id !== id; }); }); break;
      case "card-multi": ui.cardMulti = v === "1"; break;
      case "review-start":
        var q = dueCards().slice(0, 30).map(function (c) { return c.id; });
        if (q.length) ui.review = { queue: q, i: 0, show: false, ok: 0, bad: 0 };
        break;
      case "reveal": ui.review.show = true; break;
      case "ans": answerReview(btn.getAttribute("data-ok") === "1"); return;
      case "review-end": ui.review = null; break;
      case "theme": S.theme = v; save(); applyTheme(); break;
      case "export": doDownload(); return;
      case "share": doShare(); return;
      case "install":
        if (deferredInstall) { deferredInstall.prompt(); deferredInstall.userChoice.then(function () { deferredInstall = null; render(); }); }
        return;
      case "import-merge": mergeData(ui.importPending.data); ui.importPending = null; save(); toast("Đã gộp dữ liệu"); break;
      case "import-replace": S = fill(ui.importPending.data); ui.importPending = null; save(); initWeek(); applyTheme(); toast("Đã khôi phục dữ liệu"); break;
      case "import-cancel": ui.importPending = null; break;
      case "reset":
        if (ui.confirm === "reset") { S = blank(); save(); ui.confirm = null; initWeek(); applyTheme(); toast("Đã xóa dữ liệu"); }
        else ui.confirm = "reset";
        break;
    }
    render();
  });

  function confirmDelete(token, fn) {
    if (ui.confirm === token) { fn(); ui.confirm = null; save(); toast("Đã xóa"); }
    else ui.confirm = token;
  }
  function answerReview(ok) {
    var r = ui.review;
    if (!r) return;
    var id = r.queue[r.i];
    answerCard(id, ok);
    if (ok) r.ok++; else r.bad++;
    r.i++; r.show = false;
    save(); render();
  }

  /* Phím tắt khi ôn thẻ: Space hiện đáp án, 1 chưa nhớ, 2 nhớ */
  document.addEventListener("keydown", function (e) {
    if (ui.tab !== "cum" || !ui.review || e.metaKey || e.ctrlKey || e.altKey) return;
    var tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON") return;
    var r = ui.review;
    if (r.i >= r.queue.length) return;
    if (!r.show && (e.key === " " || e.key === "Enter")) { e.preventDefault(); r.show = true; render(); }
    else if (r.show && (e.key === "1" || e.key === "2")) { answerReview(e.key === "2"); }
  });

  /* ---------- chú thích điểm trên biểu đồ ---------- */
  function showTip(el) {
    var box = el.closest(".chartbox");
    if (!box) return;
    var tip = box.querySelector(".tip");
    if (!tip) { tip = document.createElement("div"); tip.className = "tip"; box.appendChild(tip); }
    var parts = (el.getAttribute("data-tip") || "").split("|");
    tip.innerHTML = esc(parts[0]) + "<small>" + esc(parts[1] || "") + "</small>";
    var a = el.getBoundingClientRect(), b = box.getBoundingClientRect();
    var x = a.left + a.width / 2 - b.left;
    x = Math.max(60, Math.min(b.width - 60, x));
    tip.style.left = x + "px";
    tip.style.top = (a.top + a.height / 2 - b.top) + "px";
  }
  function hideTip() {
    var t = $view.querySelector(".tip");
    if (t) t.remove();
  }
  $view.addEventListener("pointerover", function (e) { var h = e.target.closest && e.target.closest(".hit"); if (h && e.pointerType !== "touch") showTip(h); });
  $view.addEventListener("pointerout", function (e) { if (e.target.closest && e.target.closest(".hit") && e.pointerType !== "touch") hideTip(); });

  /* ---------- sao lưu ---------- */
  function sanitize(o) {
    var b = blank(), k;
    if (!o || typeof o !== "object") throw new Error("bad");
    if (typeof o.start === "string" && /^\d{4}-\d{2}-\d{2}$/.test(o.start)) b.start = o.start;
    if (o.ticks && typeof o.ticks === "object") for (k in o.ticks) { if (o.ticks[k]) b.ticks[k] = 1; }
    if (o.notes && typeof o.notes === "object") for (k in o.notes) { if (typeof o.notes[k] === "string") b.notes[k] = o.notes[k]; }
    ["errors", "cards", "scores"].forEach(function (name) {
      if (Array.isArray(o[name])) b[name] = o[name].filter(function (x) { return x && typeof x === "object" && x.id; });
    });
    if (o.theme === "light" || o.theme === "dark" || o.theme === "auto") b.theme = o.theme;
    return b;
  }
  function mergeData(inc) {
    Object.keys(inc.ticks).forEach(function (k) { S.ticks[k] = 1; });
    Object.keys(inc.notes).forEach(function (k) { if (!S.notes[k]) S.notes[k] = inc.notes[k]; });
    ["errors", "cards", "scores"].forEach(function (name) {
      var ids = {};
      S[name].forEach(function (x) { ids[x.id] = 1; });
      inc[name].forEach(function (x) { if (!ids[x.id]) S[name].push(x); });
    });
  }
  function backupFile() {
    var payload = { app: "hoc-tieng-anh", v: 1, exportedAt: new Date().toISOString(), data: S };
    return { blob: new Blob([JSON.stringify(payload, null, 1)], { type: "application/json" }), name: "hoc-tieng-anh-" + ymd(todayT()) + ".json" };
  }
  function doDownload() {
    var f = backupFile(), url = URL.createObjectURL(f.blob), a = document.createElement("a");
    a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    S.lastBackup = Date.now(); save(); toast("Đã tạo file sao lưu"); render();
  }
  function doShare() {
    var f = backupFile(), file = new File([f.blob], f.name, { type: "application/json" });
    navigator.share({ files: [file], title: f.name }).then(function () { S.lastBackup = Date.now(); save(); render(); }).catch(function () { /* người dùng đóng hộp chia sẻ */ });
  }

  /* ---------- khởi động ---------- */
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); deferredInstall = e; if (ui.tab === "cai-dat") render(); });
  window.addEventListener("appinstalled", function () { deferredInstall = null; if (ui.tab === "cai-dat") render(); });
  if (window.matchMedia) {
    var mq = matchMedia("(prefers-color-scheme: dark)");
    if (mq.addEventListener) mq.addEventListener("change", applyTheme);
  }
  /* Đổi ngày qua nửa đêm hoặc sang phút mới: vẽ lại phần Lịch nếu không đang gõ */
  setInterval(function () {
    var a = document.activeElement, typing = a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || a.tagName === "SELECT");
    if (ui.tab === "lich" && !typing) render();
  }, 60000);

  var rzTimer = null;
  window.addEventListener("resize", function () {
    clearTimeout(rzTimer);
    rzTimer = setTimeout(function () { if (ui.tab === "tien-do") render(); }, 150);
  });

  applyTheme();
  route();
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* tùy chọn */ }
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () { /* app vẫn chạy bình thường */ }); });
  }
})();
