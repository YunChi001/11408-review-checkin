/* ============================================================
   11408 复习打卡 —— 应用逻辑（原生 JS + localStorage）
   ============================================================ */

(function () {
  "use strict";

  /* ---------- 科目定义 ---------- */
  var SUBJECTS = [
    { key: "math",     name: "数学一", sub: "301",  icon: "📐", color: "#4e8cff", soft: "#eaf1ff" },
    { key: "english",  name: "英语一", sub: "201",  icon: "📖", color: "#ff9f68", soft: "#fff1e8" },
    { key: "politics", name: "政治",   sub: "101",  icon: "📰", color: "#ff6b8a", soft: "#ffe8ee" },
    { key: "cs408",    name: "408",    sub: "计算机", icon: "💻", color: "#34c3b5", soft: "#e4f7f4" }
  ];
  var SUBJECT_MAP = {};
  SUBJECTS.forEach(function (s) { SUBJECT_MAP[s.key] = s; });

  var WEEKDAY_CN = ["日", "一", "二", "三", "四", "五", "六"];

  /* ---------- localStorage 键 ---------- */
  var LS_DATE = "checkin_examDate_v1";
  var LS_RECORDS = "checkin_records_v1";
  var DEFAULT_EXAM_DATE = "2026-12-20";

  /* ---------- 存储读写 ---------- */
  function getExamDate() {
    var v = localStorage.getItem(LS_DATE);
    return isValidDateStr(v) ? v : DEFAULT_EXAM_DATE;
  }
  function setExamDate(v) { localStorage.setItem(LS_DATE, v); }

  function getRecords() {
    try {
      var raw = localStorage.getItem(LS_RECORDS);
      var obj = raw ? JSON.parse(raw) : {};
      return obj && typeof obj === "object" ? obj : {};
    } catch (e) {
      return {};
    }
  }
  function setRecords(obj) { localStorage.setItem(LS_RECORDS, JSON.stringify(obj)); }

  /* ---------- 日期工具（本地时区，避免 UTC 偏移） ---------- */
  function pad(n) { return n < 10 ? "0" + n : "" + n; }
  function dateKey(d) {
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function todayKey() {
    var d = new Date();
    d.setHours(0, 0, 0, 0);
    return dateKey(d);
  }
  function parseKey(k) {
    var p = String(k).split("-");
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }
  function addDays(d, n) {
    var nd = new Date(d.getTime());
    nd.setDate(nd.getDate() + n);
    return nd;
  }
  function isValidDateStr(s) {
    return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
  }
  function diffDays(a, b) {
    // a - b，按日历天（各自归零到 0 点）
    var da = new Date(a.getFullYear(), a.getMonth(), a.getDate());
    var db = new Date(b.getFullYear(), b.getMonth(), b.getDate());
    return Math.round((da - db) / 86400000);
  }

  /* ---------- 打卡状态 ---------- */
  function isChecked(records, dk, subjKey) {
    var arr = records[dk];
    return !!(arr && arr.indexOf(subjKey) >= 0);
  }
  function dayHasAny(records, dk) {
    var arr = records[dk];
    return !!(arr && arr.length > 0);
  }
  function toggleCheck(subjKey) {
    var records = getRecords();
    var dk = todayKey();
    var arr = records[dk] ? records[dk].slice() : [];
    var i = arr.indexOf(subjKey);
    if (i >= 0) {
      arr.splice(i, 1);
    } else {
      arr.push(subjKey);
    }
    if (arr.length === 0) {
      delete records[dk];
    } else {
      records[dk] = arr;
    }
    setRecords(records);
    return arr.indexOf(subjKey) >= 0; // 返回是否变为已打卡
  }

  /* ---------- 连续打卡天数 ---------- */
  function computeStreak(records) {
    var cursor = new Date();
    cursor.setHours(0, 0, 0, 0);
    // 今天没打卡就看昨天，昨天也没有则连续 0 天
    if (!dayHasAny(records, dateKey(cursor))) {
      cursor = addDays(cursor, -1);
      if (!dayHasAny(records, dateKey(cursor))) return 0;
    }
    var streak = 0;
    while (dayHasAny(records, dateKey(cursor))) {
      streak++;
      cursor = addDays(cursor, -1);
    }
    return streak;
  }

  /* ---------- 渲染：今日打卡科目卡 ---------- */
  function renderSubjects(records) {
    var grid = document.getElementById("subjectGrid");
    var dk = todayKey();
    grid.innerHTML = "";
    SUBJECTS.forEach(function (s) {
      var checked = isChecked(records, dk, s.key);
      var card = document.createElement("div");
      card.className = "subject-card" + (checked ? " checked" : "");
      card.style.setProperty("--subject-color", s.color);
      card.style.setProperty("--subject-soft", s.soft);
      card.setAttribute("role", "button");
      card.setAttribute("tabindex", "0");
      card.setAttribute("data-key", s.key);
      card.innerHTML =
        '<div class="subject-icon">' + s.icon + "</div>" +
        '<div class="subject-name">' + s.name + "</div>" +
        '<div class="subject-sub">' + s.sub + "</div>" +
        '<div class="subject-check">' + (checked ? "已打卡" : "打卡") + "</div>";

      function handle() {
        var nowChecked = toggleCheck(s.key);
        render();
        if (nowChecked) {
          var el = grid.querySelector('[data-key="' + s.key + '"]');
          if (el) el.classList.add("just-checked");
        }
      }
      card.addEventListener("click", handle);
      card.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); handle(); }
      });
      grid.appendChild(card);
    });
  }

  /* ---------- 渲染：连续 / 今日概览 ---------- */
  function renderStats(records) {
    var dk = todayKey();
    var doneToday = records[dk] ? records[dk].length : 0;

    // 今日日期
    var now = new Date();
    document.getElementById("todayDate").textContent =
      (now.getMonth() + 1) + "月" + now.getDate() + "日 周" + WEEKDAY_CN[now.getDay()];

    // 今日进度
    document.getElementById("todayDone").textContent = doneToday;
    document.getElementById("todayBarFill").style.width = (doneToday / SUBJECTS.length * 100) + "%";

    // 连续打卡
    var streak = computeStreak(records);
    document.getElementById("streakNum").textContent = streak;
    var hint = document.getElementById("streakHint");
    if (doneToday > 0) {
      hint.textContent = "今天已打卡，继续保持！";
    } else if (dayHasAny(records, dateKey(addDays(new Date(), -1)))) {
      hint.textContent = "今天还没打卡，别断了连续记录～";
    } else {
      hint.textContent = streak > 0 ? "继续加油！" : "开始你的第一天打卡吧";
    }
  }

  /* ---------- 本周起始（周一） ---------- */
  function startOfWeek(d) {
    var nd = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var day = nd.getDay(); // 0=周日 ... 6=周六
    var shift = (day === 0) ? -6 : (1 - day); // 挪到周一
    nd.setDate(nd.getDate() + shift);
    return nd;
  }

  /* ---------- 渲染：本周进度 ---------- */
  function renderWeek(records) {
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var monday = startOfWeek(today);

    // 周标签
    var sunday = addDays(monday, 6);
    document.getElementById("weekLabel").textContent =
      (monday.getMonth() + 1) + "." + monday.getDate() + " - " +
      (sunday.getMonth() + 1) + "." + sunday.getDate();

    var matrix = document.getElementById("weekMatrix");
    matrix.innerHTML = "";

    var days = [];
    for (var i = 0; i < 7; i++) days.push(addDays(monday, i));

    // 表头：左上角 + 7 天
    var corner = document.createElement("div");
    corner.className = "wm-corner";
    corner.textContent = "科目 \\ 日";
    matrix.appendChild(corner);

    days.forEach(function (d, idx) {
      var isToday = dateKey(d) === dateKey(today);
      var cell = document.createElement("div");
      cell.className = "wm-day" + (isToday ? " today" : "");
      cell.innerHTML = "周" + WEEKDAY_CN[d.getDay()] +
        '<span class="wm-date">' + (d.getMonth() + 1) + "/" + d.getDate() + "</span>";
      matrix.appendChild(cell);
    });

    // 每个科目一行：行标签 + 7 个格子
    var weekCount = {}; // 每科本周打卡天数
    SUBJECTS.forEach(function (s) { weekCount[s.key] = 0; });

    SUBJECTS.forEach(function (s) {
      var label = document.createElement("div");
      label.className = "wm-row-label";
      label.innerHTML = '<span class="wm-dot" style="background:' + s.color + '"></span>' + s.name;
      matrix.appendChild(label);

      days.forEach(function (d) {
        var dk = dateKey(d);
        var done = isChecked(records, dk, s.key);
        if (done) weekCount[s.key]++;
        var cell = document.createElement("div");
        var cls = "wm-cell";
        if (dateKey(d) === dateKey(today)) cls += " today-col";
        if (done) cls += " done";
        else if (d > today) cls += " future";
        cell.className = cls;
        cell.style.setProperty("--cell-color", s.color);
        cell.title = s.name + " · " + (d.getMonth() + 1) + "/" + d.getDate() + (done ? " ✓" : "");
        matrix.appendChild(cell);
      });
    });

    // 每科进度条
    var prog = document.getElementById("weekProgress");
    prog.innerHTML = "";
    SUBJECTS.forEach(function (s) {
      var c = weekCount[s.key];
      var pct = Math.round(c / 7 * 100);
      var item = document.createElement("div");
      item.className = "wp-item";
      item.innerHTML =
        '<div class="wp-top">' +
          '<span class="wp-name"><span class="wm-dot" style="background:' + s.color + '"></span>' + s.name + "</span>" +
          '<span class="wp-count">' + c + "/7 天</span>" +
        "</div>" +
        '<div class="wp-bar"><div class="wp-bar-fill" style="background:' + s.color + '" data-w="' + pct + '"></div></div>';
      prog.appendChild(item);
    });
    // 触发进度条动画
    requestAnimationFrame(function () {
      prog.querySelectorAll(".wp-bar-fill").forEach(function (el) {
        el.style.width = el.getAttribute("data-w") + "%";
      });
    });
  }

  /* ---------- 渲染：最近 14 天记录 ---------- */
  function renderHistory(records) {
    var box = document.getElementById("history");
    box.innerHTML = "";
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var tk = dateKey(today);

    for (var i = 0; i < 14; i++) {
      var d = addDays(today, -i);
      var dk = dateKey(d);
      var arr = records[dk] || [];
      var row = document.createElement("div");
      row.className = "hist-row" + (dk === tk ? " today-row" : "");

      var dateTxt = (d.getMonth() + 1) + "月" + d.getDate() + "日" +
        '<span class="hist-weekday">周' + WEEKDAY_CN[d.getDay()] + "</span>";
      if (dk === tk) dateTxt = "今天 " + dateTxt;

      var dots = "";
      SUBJECTS.forEach(function (s) {
        var done = arr.indexOf(s.key) >= 0;
        dots += '<span class="hist-dot' + (done ? " done" : "") + '" style="--dot-color:' + s.color +
          '" title="' + s.name + (done ? " 已打卡" : " 未打卡") + '">' +
          (done ? '<span class="hist-emoji">' + s.icon + "</span>" : "") + "</span>";
      });

      row.innerHTML =
        '<span class="hist-date">' + dateTxt + "</span>" +
        '<span class="hist-dots">' + dots + "</span>" +
        '<span class="hist-count">' + arr.length + "/4</span>";
      box.appendChild(row);
    }
  }

  /* ---------- 倒计时 ---------- */
  function formatExamLabel(dk) {
    var d = parseKey(dk);
    return d.getFullYear() + " 年 " + (d.getMonth() + 1) + " 月 " + d.getDate() + " 日 周" + WEEKDAY_CN[d.getDay()];
  }
  function updateCountdown() {
    var examStr = getExamDate();
    document.getElementById("examDateLabel").textContent = formatExamLabel(examStr);

    var exam = parseKey(examStr);
    exam.setHours(0, 0, 0, 0);
    var now = new Date();
    var diff = exam.getTime() - now.getTime();
    if (diff < 0) diff = 0;

    var totalSec = Math.floor(diff / 1000);
    var days = Math.floor(totalSec / 86400);
    var hours = Math.floor((totalSec % 86400) / 3600);
    var mins = Math.floor((totalSec % 3600) / 60);
    var secs = totalSec % 60;

    document.getElementById("cdDays").textContent = days;
    document.getElementById("cdHours").textContent = pad(hours);
    document.getElementById("cdMins").textContent = pad(mins);
    document.getElementById("cdSecs").textContent = pad(secs);
  }

  /* ---------- 总渲染 ---------- */
  function render() {
    var records = getRecords();
    renderSubjects(records);
    renderStats(records);
    renderWeek(records);
    renderHistory(records);
    updateCountdown();
  }

  /* ---------- 设置弹窗 ---------- */
  function openSettings() {
    var input = document.getElementById("examDateInput");
    input.value = getExamDate();
    document.getElementById("settingsModal").hidden = false;
  }
  function closeSettings() {
    document.getElementById("settingsModal").hidden = true;
  }
  function saveSettings() {
    var input = document.getElementById("examDateInput");
    var v = input.value;
    if (!isValidDateStr(v)) {
      alert("请选择一个有效的考试日期");
      return;
    }
    setExamDate(v);
    closeSettings();
    updateCountdown();
  }

  /* ---------- 初始化 ---------- */
  function init() {
    document.getElementById("settingsBtn").addEventListener("click", openSettings);
    document.getElementById("cancelSettings").addEventListener("click", closeSettings);
    document.getElementById("saveSettings").addEventListener("click", saveSettings);
    document.getElementById("settingsModal").addEventListener("click", function (e) {
      if (e.target === this) closeSettings();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeSettings();
    });

    render();
    // 每秒刷新倒计时
    setInterval(updateCountdown, 1000);
    // 跨天时自动刷新「今日打卡」
    var lastDay = todayKey();
    setInterval(function () {
      var now = todayKey();
      if (now !== lastDay) { lastDay = now; render(); }
    }, 60 * 1000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
