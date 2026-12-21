// Project page behaviour: episode picker, iteration explorer, section navigation.
(function () {
  "use strict";

  // ---- Episode picker ----------------------------------------------------
  var player = document.getElementById("player");
  var playerCaption = document.getElementById("player-caption");
  document.querySelectorAll(".thumb").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var ep = btn.dataset.ep;
      document.querySelectorAll(".thumb").forEach(function (b) { b.classList.toggle("active", b === btn); });
      player.poster = "assets/videos/act_v6_seed42_ep" + ep + "_poster.jpg";
      player.src = "assets/videos/act_v6_seed42_ep" + ep + ".mp4";
      playerCaption.textContent = btn.dataset.caption;
      var p = player.play();
      if (p && p.catch) p.catch(function () {});
    });
  });

  // ---- Iteration explorer ------------------------------------------------
  // Successes out of 50 (seed 42, pre-fix simulator), from report/scripts/make_figures.py.
  // Order of `runs`: re-plan every 100 steps, every 50 steps, temporal ensembling; null = not run.
  var MODES = [
    { name: "Open loop (100)", color: "var(--grey-bar)" },
    { name: "Re-plan every 50", color: "var(--accent-2)" },
    { name: "Temporal ensembling", color: "var(--accent)" }
  ];
  var VERSIONS = [
    { id: "v0", runs: [0, null, null],
      change: "Course default recording area (50 demonstrations).",
      why: "The baseline. The verifier found no demonstration inside the evaluation area: 0 of 12 position cells covered." },
    { id: "v1", runs: [5, 19, 17],
      change: "Recording centred on the evaluation area (47 demonstrations).",
      why: "Every coverage cell is now met, but open-loop 100-step chunks never correct a grasp error (5/50). Re-planning more often lifts the same checkpoint to 17\u201319/50." },
    { id: "v2", runs: [null, 3, null],
      change: "+149 episodes of the v1 design (196 in total).",
      why: "More data made it worse. The policy copied the demonstrations' high gripper-close height more faithfully, and that height works only when the hand is perfectly centred." },
    { id: "v3b", runs: [null, 14, 30],
      change: "Align above the block, then descend, with up to 3 cm perturbation.",
      why: "The first green grasp became accurate (0.4 cm median error), but the policy now stalled wherever the demonstrations paused." },
    { id: "v4", runs: [10, 32, 40],
      change: "Descend fully before closing; remove idle segments.",
      why: "Stalls disappeared and the blue block was solved. All 10 remaining failures were missed green grasps." },
    { id: "v6", runs: [null, 43, 50],
      change: "Green grasp target shifted 0.6 cm toward \u2212x (198 demonstrations).",
      why: "A tolerance test showed that +x grasp errors fail and \u2212x errors do not, and act_v4 drifted +0.3 to +0.8 cm. This is the final dataset." }
  ];

  var iter = document.getElementById("iter");
  if (iter) {
    var tabs = iter.querySelector(".iter-tabs");
    var changeEl = iter.querySelector(".iter-change");
    var whyEl = iter.querySelector(".iter-why");
    var bars = iter.querySelector(".iter-bars");

    bars.innerHTML = MODES.map(function (m) {
      return '<div class="bar-row"><span>' + m.name + '</span>' +
        '<div class="bar-track"><div class="bar-fill" style="background:' + m.color + '"></div></div>' +
        '<span class="bar-val"></span></div>';
    }).join("");
    var rows = bars.querySelectorAll(".bar-row");

    VERSIONS.forEach(function (v, i) {
      var best = Math.max.apply(null, v.runs.filter(function (r) { return r !== null; }));
      var b = document.createElement("button");
      b.type = "button";
      b.setAttribute("role", "tab");
      b.innerHTML = "act_" + v.id + " <small>" + best + "/50</small>";
      b.addEventListener("click", function () { select(i); });
      tabs.appendChild(b);
    });

    var current = 0;
    function select(i) {
      current = i;
      var v = VERSIONS[i];
      tabs.querySelectorAll("button").forEach(function (b, j) {
        b.setAttribute("aria-selected", j === i ? "true" : "false");
        b.tabIndex = j === i ? 0 : -1;
      });
      changeEl.textContent = v.change;
      whyEl.textContent = v.why;
      v.runs.forEach(function (r, k) {
        var row = rows[k];
        row.classList.toggle("na", r === null);
        row.querySelector(".bar-fill").style.width = r === null ? "0" : (r / 50 * 100) + "%";
        row.querySelector(".bar-val").textContent = r === null ? "not run" : r + "/50";
      });
    }

    tabs.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      e.stopPropagation();
      var n = VERSIONS.length;
      select((current + (e.key === "ArrowRight" ? 1 : n - 1)) % n);
      tabs.querySelectorAll("button")[current].focus();
    });

    select(VERSIONS.length - 1);
  }

  // ---- Section navigation (dots + arrow keys, for presenting) -----------
  var sections = Array.prototype.slice.call(document.querySelectorAll("[data-section]"));
  var dots = document.querySelector(".dots");
  sections.forEach(function (s) {
    var a = document.createElement("a");
    a.href = "#" + s.id;
    a.setAttribute("aria-label", s.dataset.section);
    a.innerHTML = "<span>" + s.dataset.section + "</span>";
    dots.appendChild(a);
  });
  var dotLinks = dots.querySelectorAll("a");

  function currentIndex() {
    var y = window.scrollY + window.innerHeight * 0.3;
    var idx = 0;
    sections.forEach(function (s, i) { if (s.offsetTop <= y) idx = i; });
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) idx = sections.length - 1;
    return idx;
  }
  function updateDots() {
    var idx = currentIndex();
    dotLinks.forEach(function (a, i) { a.classList.toggle("on", i === idx); });
  }
  window.addEventListener("scroll", updateDots, { passive: true });
  window.addEventListener("resize", updateDots);
  updateDots();

  document.addEventListener("keydown", function (e) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    var t = e.target;
    if (t && (t.tagName === "VIDEO" || t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    // While a smooth scroll is still running, count from where it is heading.
    var idx = Date.now() - lastJump.time < 900 ? lastJump.index : currentIndex();
    var next = Math.max(0, Math.min(sections.length - 1, idx + (e.key === "ArrowRight" ? 1 : -1)));
    if (next === idx) return;
    e.preventDefault();
    lastJump = { index: next, time: Date.now() };
    sections[next].scrollIntoView({ block: "start" });
  });
  var lastJump = { index: 0, time: 0 };
})();
