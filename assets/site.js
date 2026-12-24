/* Lars Maakt Websites — site.js
   Alleen wat nodig is: mobiel menu, scroll-reveal, header-state, configurator. */
(function () {
  "use strict";

/* ================= gedeelde formulier-aflevering =================
   Met een endpoint (Formspree/FormSubmit/Netlify) gaat de aanvraag automatisch
   naar de mailbox. Zonder endpoint valt hij terug op het mailprogramma van de
   bezoeker. Mislukt het versturen, dan blijft de mail-knop als vangnet staan. */
window.faber = {
  endpoint: function () {
    var m = document.querySelector('meta[name="form-endpoint"]');
    return m && m.content ? m.content.trim() : "";
  },
  mode: function () {
    var m = document.querySelector('meta[name="form-mode"]');
    return m && m.content ? m.content.trim() : "";
  },
  lokaal: function () {
    return /^(localhost|127\.|0\.0\.0\.0|\[)/.test(location.hostname) || location.protocol === "file:";
  },
  /* Netlify vangt formulieren alleen op zijn eigen domein op */
  opNetlify: function () {
    return /\.netlify\.app$/i.test(location.hostname);
  },
  /* kan dit formulier überhaupt zelf versturen? */
  kan: function () {
    return !!(this.endpoint() || (this.mode() === "netlify" && this.opNetlify()));
  },
  send: function (kind, data, onDone, onFail) {
    var url = this.endpoint();
    var mode = this.mode();

    /* Netlify vangt het formulier op dezelfde site op: geen derde partij, geen CORS.
       Alleen zinvol buiten localhost; lokaal bestaat er geen formulier-endpoint. */
    if (mode === "netlify" && this.opNetlify()) {
      var fd = new FormData();
      fd.append("form-name", kind.toLowerCase());
      Object.keys(data).forEach(function (k) { fd.append(k, data[k]); });
      fetch(location.pathname, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams(fd).toString()
      }).then(function (r) {
        if (!r.ok) throw new Error("status " + r.status);
        onDone(true);
      }).catch(function () { onFail(); });
      return;
    }

    if (!url) { onDone(false); return; }
    var body = {};
    Object.keys(data).forEach(function (k) { body[k] = data[k]; });
    body._subject = kind + " via " + location.hostname;
    body._template = "table";
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 9000);
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      clearTimeout(timer);
      if (!r.ok) throw new Error("status " + r.status);
      onDone(true);
    }).catch(function () {
      clearTimeout(timer);
      onFail();
    });
  }
};

  /* ---------- mobiel menu ---------- */
  var burger = document.querySelector(".burger");
  var nav = document.getElementById("nav");
  if (burger && nav) {
    burger.addEventListener("click", function () {
      var open = nav.getAttribute("data-open") === "true";
      nav.setAttribute("data-open", String(!open));
      burger.setAttribute("aria-expanded", String(!open));
    });
    nav.addEventListener("click", function (e) {
      if (e.target.tagName === "A") {
        nav.setAttribute("data-open", "false");
        burger.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* ---------- reveal bij scrollen ---------- */
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var items = document.querySelectorAll(".reveal");
  if (!reduce && "IntersectionObserver" in window && items.length) {
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            en.target.classList.add("in");
            io.unobserve(en.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.06 }
    );
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add("in"); });
  }

  /* ---------- header krijgt rand bij scrollen ---------- */
  var hdr = document.querySelector(".hdr");
  if (hdr) {
    var last = 0;
    window.addEventListener("scroll", function () {
      var y = window.scrollY;
      if ((y > 12) !== (last > 12)) {
        hdr.style.boxShadow = y > 12 ? "0 10px 30px -26px rgba(0,0,0,.5)" : "none";
      }
      last = y;
    }, { passive: true });
  }

  /* ---------- preview-frames op schaal ---------- */
  var views = document.querySelectorAll(".frame__view");
  if (views.length) {
    var fit = function () {
      views.forEach(function (v) {
        var f = v.querySelector("iframe");
        if (!f) return;
        var s = v.clientWidth / 1280;
        f.style.transform = "scale(" + s + ")";
      });
    };
    fit();
    window.addEventListener("resize", fit, { passive: true });
  }

  /* ================= configurator ================= */
  var root = document.getElementById("config");
  if (!root) return;

  var euro = function (n) {
    return "€\u00a0" + n.toLocaleString("nl-NL", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  };

  var linesEl = document.getElementById("sumLines");
  var totEl = document.getElementById("sumTotal");
  var splitEl = document.getElementById("sumSplit");
  var warnEl = document.getElementById("sumWarn");
  var form = document.getElementById("orderForm");
  var done = document.getElementById("done");
  var refEl = document.getElementById("ref");
  var preEl = document.getElementById("summaryText");
  var sendBtn = document.getElementById("sendBtn");

  function planData() {
    var el = root.querySelector('input[name="plan"]:checked');
    if (!el) return null;
    return { key: el.value, name: el.dataset.name, price: Number(el.dataset.price), weeks: el.dataset.weeks };
  }

  function extras() {
    return Array.prototype.map.call(
      root.querySelectorAll('input[name="extra"]:checked'),
      function (el) { return { name: el.dataset.name, price: Number(el.dataset.price) }; }
    );
  }

  function pageCount() {
    var n = Number(document.getElementById("pages").value || 0);
    return Math.max(0, Math.min(20, isNaN(n) ? 0 : n));
  }

  function state() {
    var p = planData();
    var ex = extras();
    var pages = pageCount();
    var pagesCost = pages * 75;
    var total = (p ? p.price : 0) + ex.reduce(function (s, x) { return s + x.price; }, 0) + pagesCost;
    return { plan: p, extras: ex, pages: pages, pagesCost: pagesCost, total: total };
  }

  function render() {
    var s = state();
    if (!linesEl) return;
    linesEl.innerHTML = "";
    if (!s.plan) {
      linesEl.innerHTML = '<p class="empty">Kies hiernaast een pakket om je prijs te zien.</p>';
    } else {
      linesEl.appendChild(line(s.plan.name, s.plan.price, true));
      s.extras.forEach(function (x) { linesEl.appendChild(line(x.name, x.price, false)); });
      if (s.pages > 0) {
        linesEl.appendChild(line(s.pages + " extra pagina" + (s.pages > 1 ? "'s" : "") + " × €\u00a075", s.pagesCost, false));
      }
      var pay = root.querySelector('input[name="pay"]:checked');
      if (pay) linesEl.appendChild(textLine("Betaalwijze", pay.dataset.name));
    }
    totEl.textContent = euro(s.total);
    var inclEl = document.getElementById("sumIncl");
    if (inclEl) inclEl.textContent = euro(Math.round(s.total * 1.21)) + " inclusief 21% btw";
    var half = Math.round(s.total / 2);
    splitEl.textContent =
      "50% aanbetaling (" + euro(half) + ") pas ná goedkeuring van het ontwerp, 50% bij oplevering.";
    warnEl.textContent = s.plan ? "Doorlooptijd: circa " + s.plan.weeks + " weken vanaf akkoord." : "";
    sendBtn.disabled = !s.plan;
    try {
      localStorage.setItem("faberweb.order", JSON.stringify({
        plan: s.plan ? s.plan.key : null, extras: s.extras.map(function (x) { return x.name; }),
        pages: s.pages, total: s.total,
        pay: (root.querySelector('input[name="pay"]:checked') || {}).value || null
      }));
    } catch (e) { /* private mode: geen probleem */ }
  }

  function textLine(label, value) {
    var d = document.createElement("div");
    d.className = "sum__line it";
    var a = document.createElement("span");
    a.textContent = label;
    var b = document.createElement("b");
    b.textContent = value;
    d.appendChild(a); d.appendChild(b);
    return d;
  }

  function line(label, amount, strong) {
    var d = document.createElement("div");
    d.className = "sum__line" + (strong ? " it" : "");
    var a = document.createElement("span");
    a.textContent = label;
    var b = document.createElement("b");
    b.textContent = amount === 0 ? "inbegrepen" : euro(amount);
    d.appendChild(a); d.appendChild(b);
    return d;
  }

  root.addEventListener("change", render);
  root.addEventListener("input", function (e) {
    if (e.target.id === "pages") render();
  });
  var minus = document.getElementById("pagesMinus");
  var plus = document.getElementById("pagesPlus");
  if (minus) minus.addEventListener("click", function () {
    var i = document.getElementById("pages");
    i.value = Math.max(0, Number(i.value || 0) - 1); render();
  });
  if (plus) plus.addEventListener("click", function () {
    var i = document.getElementById("pages");
    i.value = Math.min(20, Number(i.value || 0) + 1); render();
  });

  /* ---------- voorsselectie uit de URL (?pakket=groei&extra=seo) ---------- */
  (function () {
    var q = new URLSearchParams(location.search);
    var pk = q.get("pakket");
    if (pk) {
      var r = root.querySelector('input[name="plan"][value="' + pk.replace(/[^a-z]/g, "") + '"]');
      if (r) r.checked = true;
    }
    var ex = q.get("extra");
    if (ex) {
      var c = root.querySelector('input[name="extra"][value="' + ex.replace(/[^a-z]/g, "") + '"]');
      if (c) c.checked = true;
    }
  })();

  render();

  /* ---------- verzenden ---------- */
  function invalid(field, on) {
    var wrap = field.closest(".field");
    if (wrap) wrap.setAttribute("data-invalid", on ? "true" : "false");
    return !on;
  }

  function validate() {
    var ok = true;
    ["naam", "email", "bedrijf", "omschrijving"].forEach(function (id) {
      var f = document.getElementById(id);
      var good = f.value.trim().length > (id === "omschrijving" ? 9 : 1);
      if (id === "email") good = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.value.trim());
      if (!invalid(f, !good)) ok = false;
    });
    var acc = document.getElementById("akkoord");
    var accWrap = acc.closest(".check");
    if (!acc.checked) {
      if (accWrap) accWrap.style.color = "var(--accent)";
      ok = false;
      acc.focus();
    } else if (accWrap) { accWrap.style.color = ""; }
    return ok;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!validate()) {
      var firstBad = form.querySelector('[data-invalid="true"] input, [data-invalid="true"] textarea');
      if (firstBad) firstBad.focus();
      return;
    }
    var s = state();
    if (!s.plan) return;

    var ref = "ZS-" + new Date().toISOString().slice(2, 10).replace(/-/g, "") + "-" +
      String(Math.floor(Math.random() * 900) + 100);

    var g = function (id) { return document.getElementById(id).value.trim() || "—"; };
    var txt = [
      "OPDRACHTBEVESTIGING / AANVRAAG",
      "Referentie: " + ref,
      "",
      "Pakket: " + s.plan.name + "  (" + euro(s.plan.price) + ")",
      "Extra pagina's: " + s.pages + (s.pages ? "  (" + euro(s.pagesCost) + ")" : ""),
      "Extra's: " + (s.extras.length ? s.extras.map(function (x) { return x.name + " (" + euro(x.price) + ")"; }).join(", ") : "geen"),
      "Totaal: " + euro(s.total),
      "Aanbetaling (50%): " + euro(Math.round(s.total / 2)) + " — pas na goedkeuring van het ontwerp",
      "Betaalwijze: " + ((root.querySelector('input[name="pay"]:checked') || {}).dataset || {}).name,
      "",
      "Naam: " + g("naam"),
      "Bedrijf: " + g("bedrijf"),
      "E-mail: " + g("email"),
      "Telefoon: " + g("telefoon"),
      "Huidige site: " + g("huidige"),
      "Gewenste livegang: " + g("deadline"),
      "",
      "Omschrijving:",
      g("omschrijving"),
      "",
      "Verzonden: " + new Date().toLocaleString("nl-NL")
    ].join("\n");

    refEl.textContent = ref;
    preEl.textContent = txt;
    done.setAttribute("data-show", "true");
    sendBtn.textContent = "Aanvraag klaargezet ✓";

    if (window.faber && faber.kan()) {
      var kop = done.querySelector("h3");
      kop.textContent = "Bezig met versturen…";
      faber.send("Website-aanvraag", {
        referentie: ref,
        pakket: s.plan.name,
        prijs: euro(s.plan.price),
        extra_paginas: s.pages,
        extras: s.extras.map(function (x) { return x.name; }).join(", ") || "geen",
        totaal: euro(s.total),
        betaalwijze: (root.querySelector('input[name="pay"]:checked') || {dataset:{}}).dataset.name || "",
        naam: g("naam"), bedrijf: g("bedrijf"), email: g("email"), telefoon: g("telefoon"),
        huidige_site: g("huidige"), gewenste_livegang: g("deadline"), omschrijving: g("omschrijving")
      }, function (verzonden) {
        if (!verzonden) return;                    // geen endpoint: mailknop laten staan
        kop.textContent = "Aanvraag verstuurd";
        document.getElementById("mailLink").style.display = "none";
      }, function () {
        kop.textContent = "Versturen lukte niet — mail het zelf";
        document.getElementById("mailLink").style.display = "";
      });
    }

    /* mailto met dezelfde inhoud — de bezoeker houdt de regie */
    var mailto = "mailto:faberdigitaal@gmail.com" +
      "?subject=" + encodeURIComponent("Aanvraag " + ref + " — " + s.plan.name) +
      "&body=" + encodeURIComponent(txt);
    var link = document.getElementById("mailLink");
    if (link) link.href = mailto;

    done.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
  });

  var copy = document.getElementById("copyBtn");
  if (copy) copy.addEventListener("click", function () {
    var t = preEl.textContent || "";
    if (navigator.clipboard) navigator.clipboard.writeText(t);
    copy.textContent = "Gekopieerd";
    setTimeout(function () { copy.textContent = "Kopieer samenvatting"; }, 1800);
  });

  var reset = document.getElementById("resetBtn");
  if (reset) reset.addEventListener("click", function () {
    form.reset();
    document.getElementById("pages").value = "0";
    done.setAttribute("data-show", "false");
    sendBtn.textContent = "Aanvraag versturen";
    render();
    try { localStorage.removeItem("faberweb.order"); } catch (e) {}
  });
})();
