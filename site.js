// All content is in the HTML. This file only adds motion and controls; the pages read the same without it.
(function () {
  var doc = document.documentElement;
  doc.classList.add("js");
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function all(sel, root) { return [].slice.call((root || document).querySelectorAll(sel)); }

  // Scroll progress bar.
  var bar = document.getElementById("progress");
  function onScroll() {
    if (!bar) return;
    var max = doc.scrollHeight - window.innerHeight;
    bar.style.width = (max > 0 ? (window.scrollY / max) * 100 : 0) + "%";
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Reveal blocks as they enter the viewport; stagger siblings.
  var items = all(".reveal");
  if (calm || !("IntersectionObserver" in window)) {
    items.forEach(function (el) { el.classList.add("in"); });
  } else {
    var seen = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var group = [].slice.call(e.target.parentElement.children).filter(function (c) { return c.classList.contains("reveal"); });
        e.target.style.setProperty("--d", Math.min(group.indexOf(e.target), 6) * 80 + "ms");
        e.target.classList.add("in");
        seen.unobserve(e.target);
      });
    }, { threshold: 0.06, rootMargin: "0px 0px -5% 0px" });
    items.forEach(function (el) { seen.observe(el); });
  }

  // Highlight the nav link of the section in view.
  var links = all("header.site nav a[href^='#'], .case-nav a[href^='#']");
  if (links.length && "IntersectionObserver" in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) { a.classList.toggle("on", a.getAttribute("href") === "#" + e.target.id); });
      });
    }, { rootMargin: "-40% 0px -50% 0px" });
    links.forEach(function (a) {
      var target = document.getElementById(a.getAttribute("href").slice(1));
      if (target) spy.observe(target);
    });
  }

  // Count numbers up when they first appear. The final value is already in the HTML.
  function runCount(el) {
    var end = parseFloat(el.getAttribute("data-count"));
    var decimals = (el.getAttribute("data-count").split(".")[1] || "").length;
    var prefix = el.getAttribute("data-prefix") || "", suffix = el.getAttribute("data-suffix") || "";
    function show(v) {
      el.textContent = prefix + v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix;
    }
    if (calm) { show(end); return; }
    var start = performance.now();
    (function tick(now) {
      var t = Math.min((now - start) / 1300, 1);
      show(end * (1 - Math.pow(1 - t, 3)));
      if (t < 1) requestAnimationFrame(tick); else show(end);
    })(start);
  }
  if ("IntersectionObserver" in window) {
    var counted = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { runCount(e.target); counted.unobserve(e.target); }
      });
    }, { threshold: 0.6 });
    all("[data-count]").forEach(function (el) { counted.observe(el); });
  }

  // Typed role line. The first phrase is already in the HTML.
  var typed = document.querySelector(".typed");
  if (typed && !calm) {
    var phrases = (typed.getAttribute("data-phrases") || "").split("|").filter(Boolean);
    var p = 0, i = phrases[0] ? phrases[0].length : 0, erasing = true;
    var step = function () {
      if (!phrases.length) return;
      if (erasing) {
        i -= 1;
        typed.textContent = phrases[p].slice(0, i);
        if (i <= 0) { erasing = false; p = (p + 1) % phrases.length; }
        setTimeout(step, 26);
      } else {
        i += 1;
        typed.textContent = phrases[p].slice(0, i);
        if (i >= phrases[p].length) { erasing = true; setTimeout(step, 3600); } else { setTimeout(step, 50); }
      }
    };
    setTimeout(step, 2600);
  }

  // Sticky offsets follow the real header height, which grows when the header wraps on narrow screens.
  var siteHeader = document.querySelector("header.site"), caseNav = document.querySelector(".case-nav");
  function measure() {
    if (!siteHeader) return;
    var hh = Math.round(siteHeader.getBoundingClientRect().height);
    var root = document.documentElement.style;
    root.setProperty("--header-h", hh + "px");
    root.setProperty("--stick-h", hh + (caseNav ? Math.round(caseNav.getBoundingClientRect().height) : 0) + "px");
  }
  measure();
  window.addEventListener("resize", measure);
  window.addEventListener("load", measure);

  // Project rail: autoplay, arrows, dots, counter, keyboard. Without JS it is a plain horizontal scroll list.
  var rail = document.querySelector(".rail");
  if (rail) {
    var slides = all(".slide", rail);
    var prev = document.querySelector(".rail-btn.prev"), next = document.querySelector(".rail-btn.next");
    var count = document.querySelector(".rail-count b"), dotsBox = document.querySelector(".dots");
    var current = 0, playing = !calm, hovering = false, visible = false, timer = null;
    var dots = slides.map(function (s, n) {
      var b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-label", "Show project " + (n + 1));
      b.addEventListener("click", function () { playing = false; go(n); });
      if (dotsBox) dotsBox.appendChild(b);
      return b;
    });
    function go(n, instant) {
      n = (n + slides.length) % slides.length;
      var s = slides[n];
      rail.scrollTo({ left: s.offsetLeft - rail.offsetLeft - (rail.clientWidth - s.clientWidth) / 2, behavior: calm || instant ? "auto" : "smooth" });
    }
    function mark() {
      var mid = rail.scrollLeft + rail.clientWidth / 2, best = 0, gap = Infinity;
      slides.forEach(function (s, n) {
        var d = Math.abs(s.offsetLeft - rail.offsetLeft + s.clientWidth / 2 - mid);
        if (d < gap) { gap = d; best = n; }
      });
      current = best;
      slides.forEach(function (s, n) { s.classList.toggle("current", n === best); });
      dots.forEach(function (b, n) { b.classList.toggle("on", n === best); });
      if (count) count.textContent = String(best + 1);
    }
    function restart() {
      clearInterval(timer);
      timer = setInterval(function () {
        if (playing && visible && !hovering && !document.hidden) go(current + 1);
      }, 5600);
    }
    // Clicking any slide, even one peeking in from the side, brings it to the centre.
    slides.forEach(function (s, n) {
      s.addEventListener("click", function () { if (n !== current) { playing = false; go(n); } });
    });
    // Headline numbers elsewhere on the page open the project they come from.
    all("[data-slide]").forEach(function (a) {
      a.addEventListener("click", function (e) {
        var n = parseInt(a.getAttribute("data-slide"), 10);
        var work = document.getElementById("work");
        playing = false;
        // The card is placed first, without animation, and the page scrolls afterwards:
        // phone browsers drop one of two smooth scrolls that run at the same time.
        go(n, true);
        if (work) {
          e.preventDefault();
          work.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
          if (history.replaceState) history.replaceState(null, "", "#work");
        }
      });
    });
    var ticking = false;
    rail.addEventListener("scroll", function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () { mark(); ticking = false; });
    }, { passive: true });
    // Any manual control stops autoplay; it starts again the next time the section scrolls back into view.
    if (prev) prev.addEventListener("click", function () { playing = false; go(current - 1); });
    if (next) next.addEventListener("click", function () { playing = false; go(current + 1); });
    rail.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { e.preventDefault(); playing = false; go(current + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); playing = false; go(current - 1); }
    });
    rail.addEventListener("pointerenter", function () { hovering = true; });
    rail.addEventListener("pointerleave", function () { hovering = false; });
    rail.addEventListener("focusin", function () { hovering = true; });
    rail.addEventListener("focusout", function () { hovering = false; });
    rail.addEventListener("touchstart", function () { playing = false; }, { passive: true });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        var now = entries[0].isIntersecting;
        if (now && !visible && !calm) { playing = true; restart(); }
        visible = now;
      }, { threshold: 0.5 }).observe(rail);
    } else {
      visible = true;
    }
    window.addEventListener("resize", mark);
    mark();
    restart();
  }

  // Clicking an experience card brings it to the top of the screen and highlights it.
  var cards = all(".xp");
  cards.forEach(function (card) {
    card.addEventListener("click", function (e) {
      if (e.target.closest("a")) return;
      cards.forEach(function (c) { c.classList.toggle("picked", c === card); });
      card.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    });
  });
  all(".tl .yr").forEach(function (a) {
    a.addEventListener("click", function () {
      var id = a.getAttribute("href").slice(1);
      cards.forEach(function (c) { c.classList.toggle("picked", c.id === id); });
    });
  });

  // Glow follows the pointer on project slides.
  all(".slide").forEach(function (card) {
    card.addEventListener("pointermove", function (e) {
      var r = card.getBoundingClientRect();
      card.style.setProperty("--mx", ((e.clientX - r.left) / r.width) * 100 + "%");
      card.style.setProperty("--my", ((e.clientY - r.top) / r.height) * 100 + "%");
    });
  });

  // Night sky: twinkling stars in three depths, eight zodiac constellations, and the odd shooting star.
  var canvas = document.getElementById("sky");
  if (!canvas) return;
  var ctx = canvas.getContext("2d");
  var stars = [], shots = [], placed = [], w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
  var tints = ["255,255,255", "255,214,240", "214,200,255", "190,220,255"];
  var portrait = document.querySelector(".portrait");
  var DRIFT = 0.62;

  // Stylised stick figures: p = star positions in a unit box, l = lines between them, a = height / width.
  var SIGNS = [
    { name: "Capricorn", a: 0.62,
      p: [[0, 0], [0.06, 0.16], [0.24, 0.72], [0.32, 0.92], [0.5, 0.86], [0.64, 0.74], [0.8, 0.56], [1, 0.36], [0.88, 0.36], [0.7, 0.32], [0.48, 0.24]],
      l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 0]] },
    { name: "Leo", a: 0.7,
      p: [[0.12, 0.22], [0.22, 0.05], [0.36, 0.18], [0.38, 0.42], [0.28, 0.58], [0.25, 0.86], [0.75, 0.82], [1, 0.72], [0.78, 0.46]],
      l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 3], [8, 6]] },
    { name: "Libra", a: 0.95,
      p: [[0.5, 0], [0.12, 0.38], [0.84, 0.42], [0.26, 1], [0.9, 0.94]],
      l: [[0, 1], [1, 2], [2, 0], [1, 3], [2, 4]] },
    { name: "Aquarius", a: 0.8,
      p: [[0, 0.62], [0.2, 0.36], [0.46, 0.2], [0.6, 0.22], [0.67, 0.14], [0.75, 0.22], [0.64, 0.02], [0.5, 0.52], [0.68, 0.64], [0.74, 0.92], [0.9, 0.58], [1, 0.78]],
      l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [4, 6], [2, 7], [7, 8], [8, 9], [8, 10], [10, 11]] },
    { name: "Virgo", a: 1.0,
      p: [[0.42, 1], [0.46, 0.7], [0.56, 0.46], [0.72, 0.4], [0.96, 0.3], [0.4, 0.26], [0.3, 0], [0.2, 0.52], [0, 0.46], [0.08, 0.8]],
      l: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 6], [5, 7], [7, 8], [7, 9], [1, 7]] },
    { name: "Sagittarius", a: 0.75,
      p: [[0.3, 0.95], [0.35, 0.6], [0.46, 0.26], [0.66, 0.5], [0.86, 0.44], [0.92, 0.72], [0.72, 0.88], [0.08, 0.72], [0.56, 0.02]],
      l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0], [1, 3], [3, 6], [7, 1], [7, 0], [2, 8]] },
    { name: "Cancer", a: 1.05,
      p: [[0.5, 0], [0.5, 0.42], [0.53, 0.58], [0.22, 1], [0.96, 0.9]],
      l: [[0, 1], [1, 2], [2, 3], [2, 4]] },
    { name: "Pisces", a: 0.85,
      p: [[0.05, 0.95], [0.18, 0.7], [0.28, 0.45], [0.36, 0.2], [0.4, 0], [0.48, 0.12], [0.3, 0.9], [0.5, 0.86], [0.7, 0.8], [0.8, 0.78], [0.88, 0.7], [0.97, 0.75], [1, 0.86], [0.92, 0.93], [0.82, 0.89]],
      l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 3], [0, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, 13], [13, 14], [14, 9]] }
  ];

  // Capricorn sits large in the first screen; the rest alternate down the sides of the page.
  function layout() {
    var maxScroll = Math.max(0, doc.scrollHeight - h);
    var skyH = h + maxScroll * DRIFT;
    var narrow = w < 900;
    placed = SIGNS.map(function (s, n) {
      if (n === 0) {
        var big = Math.min(w * (narrow ? 0.7 : 0.36), 520);
        return { s: s, size: big, x: narrow ? w * 0.15 : w * 0.34, y: Math.max(118, h * 0.11), main: true };
      }
      var size = Math.min(w * (narrow ? 0.42 : 0.2), 290);
      var left = n % 2 === 1;
      var span = Math.max(skyH - h * 0.95 - size, 1);
      return { s: s, size: size, x: left ? w * 0.025 : w - size - w * 0.035, y: h * 0.72 + (span * (n - 1)) / (SIGNS.length - 2), main: false };
    });
  }

  function resize() {
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var total = Math.round(Math.min(420, (w * h) / 3600));
    stars = [];
    for (var n = 0; n < total; n++) {
      var depth = Math.random();
      stars.push({
        x: Math.random() * w, y: Math.random() * h, depth: depth,
        r: 0.35 + depth * depth * 1.6, tint: tints[(Math.random() * tints.length) | 0],
        phase: Math.random() * 6.283, speed: 0.6 + Math.random() * 1.8
      });
    }
    layout();
    if (calm) draw(0);
  }

  function drawSign(c, t, offset) {
    var top = c.y - offset * DRIFT, s = c.s, hh = c.size * s.a;
    if (top > h + 40 || top + hh < -40) return;
    var line = c.main ? 0.4 : 0.2, n;
    ctx.lineWidth = c.main ? 1.5 : 1.1;
    ctx.strokeStyle = "rgba(255,190,232," + line + ")";
    ctx.beginPath();
    for (n = 0; n < s.l.length; n++) {
      var a = s.p[s.l[n][0]], b = s.p[s.l[n][1]];
      ctx.moveTo(c.x + a[0] * c.size, top + a[1] * hh);
      ctx.lineTo(c.x + b[0] * c.size, top + b[1] * hh);
    }
    ctx.stroke();
    for (n = 0; n < s.p.length; n++) {
      var x = c.x + s.p[n][0] * c.size, y = top + s.p[n][1] * hh;
      var glow = calm ? 0.8 : 0.6 + 0.4 * Math.sin(t * 0.0016 + n * 1.7);
      var r = c.main ? 3 : 2.1;
      ctx.fillStyle = "rgba(255,170,225," + glow * (c.main ? 0.24 : 0.12) + ")";
      ctx.beginPath(); ctx.arc(x, y, r * 3.4, 0, 6.283); ctx.fill();
      ctx.fillStyle = "rgba(255,244,252," + (c.main ? 0.6 + glow * 0.35 : 0.4 + glow * 0.3) + ")";
      ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    }
  }

  function draw(t) {
    ctx.clearRect(0, 0, w, h);
    var offset = window.scrollY, n;
    for (n = 0; n < stars.length; n++) {
      var s = stars[n];
      var y = (s.y - offset * (0.03 + s.depth * 0.16)) % h;
      if (y < 0) y += h;
      var glow = calm ? 0.8 : 0.45 + 0.55 * Math.sin(s.phase + t * 0.001 * s.speed);
      ctx.fillStyle = "rgba(" + s.tint + "," + (0.25 + glow * 0.75 * (0.4 + s.depth * 0.6)) + ")";
      ctx.beginPath(); ctx.arc(s.x, y, s.r, 0, 6.283); ctx.fill();
      if (s.depth > 0.93) {
        ctx.fillStyle = "rgba(" + s.tint + "," + glow * 0.16 + ")";
        ctx.beginPath(); ctx.arc(s.x, y, s.r * 4, 0, 6.283); ctx.fill();
      }
    }
    for (n = 0; n < placed.length; n++) drawSign(placed[n], t, offset);
    for (var k = shots.length - 1; k >= 0; k--) {
      var m = shots[k];
      m.x += m.vx; m.y += m.vy; m.life -= 1;
      var tail = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * 14, m.y - m.vy * 14);
      tail.addColorStop(0, "rgba(255,200,235," + Math.min(1, m.life / 30) + ")");
      tail.addColorStop(1, "rgba(255,200,235,0)");
      ctx.strokeStyle = tail; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x - m.vx * 14, m.y - m.vy * 14); ctx.stroke();
      if (m.life <= 0) shots.splice(k, 1);
    }
  }

  function frame(t) {
    if (Math.random() < 0.004 && shots.length < 2) {
      shots.push({ x: Math.random() * w * 0.8, y: Math.random() * h * 0.4, vx: 7 + Math.random() * 4, vy: 2.5 + Math.random() * 2, life: 60 });
    }
    draw(t);
    if (portrait) portrait.style.setProperty("--a", (t * 0.03) % 360 + "deg");
    if (!document.hidden) requestAnimationFrame(frame);
  }

  window.addEventListener("resize", resize);
  window.addEventListener("load", function () { layout(); if (calm) draw(0); });
  resize();
  if (calm) {
    window.addEventListener("scroll", function () { draw(0); }, { passive: true });
  } else {
    document.addEventListener("visibilitychange", function () { if (!document.hidden) requestAnimationFrame(frame); });
    requestAnimationFrame(frame);
  }
})();
