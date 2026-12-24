/* Faber Digitaal — afspraak plannen
   Werkt volledig in de browser: geen server, geen externe agenda-dienst.
   De bezoeker kiest een dag en tijd, krijgt een .ics-bestand en mailt de aanvraag. */
(function () {
  "use strict";

  var daysEl = document.getElementById("days");
  var timesEl = document.getElementById("times");
  if (!daysEl || !timesEl) return;

  var form = document.getElementById("bookForm");
  var done = document.getElementById("bdone");
  var lines = document.getElementById("bLines");
  var send = document.getElementById("bSend");

  var TIMES = ["10:00", "14:00", "19:30"];
  var MAIL = "faberdigitaal@gmail.com";
  var DAGEN = ["zo", "ma", "di", "wo", "do", "vr", "za"];
  var MAANDEN = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];

  var state = { day: null, time: null };
  var days = [];

  /* komende 10 werkdagen, vanaf morgen */
  (function build() {
    var d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + 1);
    var found = 0;
    while (found < 10) {
      if (d.getDay() !== 0 && d.getDay() !== 6) days.push(new Date(d));
      d.setDate(d.getDate() + 1);
      found = days.length;
    }
  })();

  function iso(d) {
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function pad(n) {
    return (n < 10 ? "0" : "") + n;
  }
  function mooi(d) {
    return DAGEN[d.getDay()] + " " + d.getDate() + " " + MAANDEN[d.getMonth()];
  }
  function lang(d) {
    var dagen = ["zondag", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag"];
    var mnd = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus",
               "september", "oktober", "november", "december"];
    return dagen[d.getDay()] + " " + d.getDate() + " " + mnd[d.getMonth()] + " " + d.getFullYear();
  }

  days.forEach(function (d, i) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "slot";
    b.setAttribute("aria-pressed", "false");
    b.dataset.iso = iso(d);
    b.dataset.i = String(i);
    b.innerHTML = "<span>" + DAGEN[d.getDay()] + " " + d.getDate() + "</span><small>" + MAANDEN[d.getMonth()] + "</small>";
    b.addEventListener("click", function () {
      state.day = i;
      state.time = null;
      document.querySelectorAll("#days .slot").forEach(function (x) {
        x.setAttribute("aria-pressed", x === b ? "true" : "false");
      });
      renderTimes();
      renderSummary();
    });
    daysEl.appendChild(b);
  });

  function renderTimes() {
    timesEl.innerHTML = "";
    if (state.day === null) {
      timesEl.innerHTML = '<p class="empty">Kies eerst een dag.</p>';
      return;
    }
    TIMES.forEach(function (t) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "slot";
      b.setAttribute("aria-pressed", "false");
      b.textContent = t;
      b.addEventListener("click", function () {
        state.time = t;
        document.querySelectorAll("#times .slot").forEach(function (x) {
          x.setAttribute("aria-pressed", x === b ? "true" : "false");
        });
        renderSummary();
      });
      timesEl.appendChild(b);
    });
  }
  renderTimes();

  function keuze() {
    if (state.day === null || !state.time) return null;
    return { d: days[state.day], t: state.time };
  }

  function renderSummary() {
    var k = keuze();
    if (!k) {
      lines.innerHTML = '<p class="empty">Kies een dag en een tijd.</p>';
      send.disabled = true;
      return;
    }
    lines.innerHTML = "";
    [["Dag", lang(k.d)], ["Tijd", k.t + " \u2013 " + plus20(k.t)], ["Vorm", "Videobellen"]]
      .forEach(function (pair) {
        var row = document.createElement("div");
        row.className = "sum__line it";
        var a = document.createElement("span");
        a.textContent = pair[0];
        var b = document.createElement("b");
        b.textContent = pair[1];
        row.appendChild(a);
        row.appendChild(b);
        lines.appendChild(row);
      });
    send.disabled = false;
  }

  function plus20(t) {
    var p = t.split(":");
    var m = Number(p[1]) + 20;
    var h = Number(p[0]) + Math.floor(m / 60);
    m = m % 60;
    return pad(h % 24) + ":" + pad(m);
  }

  /* ---------- .ics ---------- */
  function stamp(d) {
    return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + "T" +
      pad(d.getHours()) + pad(d.getMinutes()) + "00";
  }

  function ics(k, naam, onderwerp, notitie) {
    var start = new Date(k.d);
    var hm = k.t.split(":");
    start.setHours(Number(hm[0]), Number(hm[1]), 0, 0);
    var eind = new Date(start.getTime() + 20 * 60000);
    var uid = "afspraak-" + iso(k.d) + "-" + hm.join("") + "@faberweb.nl";
    var desk = "Kennismaking van 20 minuten.\n\nOnderwerp: " + onderwerp +
      (notitie ? "\n\nToelichting: " + notitie : "") + "\n\nNaam: " + naam;
    var regels = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Faber//Afspraak//NL", "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH", "BEGIN:VEVENT", "UID:" + uid, "DTSTAMP:" + stamp(new Date()) + "Z",
      "DTSTART;TZID=Europe/Amsterdam:" + stamp(start),
      "DTEND;TZID=Europe/Amsterdam:" + stamp(eind),
      "SUMMARY:Kennismaking Faber (20 min)",
      "DESCRIPTION:" + desk.replace(/\n/g, "\\n").replace(/,/g, "\\,"),
      "LOCATION:Videobellen", "STATUS:TENTATIVE",
      "BEGIN:VALARM", "TRIGGER:-PT15M", "ACTION:DISPLAY",
      "DESCRIPTION:Kennismaking Faber over 15 minuten", "END:VALARM",
      "END:VEVENT", "END:VCALENDAR"
    ];
    return regels.join("\r\n");
  }

  /* ---------- verzenden ---------- */
  function bad(el, on) {
    var w = el.closest(".field");
    if (w) w.setAttribute("data-invalid", on ? "true" : "false");
    return !on;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var k = keuze();
    var ok = true;
    var naam = document.getElementById("bnaam");
    var mail = document.getElementById("bemail");
    if (naam.value.trim().length < 2) ok = bad(naam, true) && ok; else bad(naam, false);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail.value.trim())) ok = bad(mail, true) && ok; else bad(mail, false);
    var acc = document.getElementById("bakkoord");
    if (!acc.checked) { ok = false; acc.focus(); }
    if (!k) { ok = false; timesEl.scrollIntoView({ block: "center" }); }
    if (!ok) return;

    var g = function (id) { var el = document.getElementById(id); return (el && el.value.trim()) || "\u2014"; };
    var onderwerp = document.getElementById("bonderwerp").value;
    var notitie = g("bnotitie");
    var tekst = [
      "AFSPRAAK AANVRAGEN",
      "",
      "Dag: " + lang(k.d),
      "Tijd: " + k.t + " \u2013 " + plus20(k.t) + " (Europe/Amsterdam)",
      "Duur: 20 minuten, videobellen (link volgt per e-mail)",
      "",
      "Naam: " + g("bnaam"),
      "Bedrijf: " + g("bbedrijf"),
      "E-mail: " + g("bemail"),
      "Onderwerp: " + onderwerp,
      "Toelichting: " + notitie
    ].join("\n");

    var icsText = ics(k, g("bnaam"), onderwerp, notitie);
    var blob = new Blob([icsText], { type: "text/calendar;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var link = document.getElementById("bics");
    link.href = url;
    link.download = "kennismaking-faber-" + iso(k.d) + ".ics";

    document.getElementById("bref").textContent = lang(k.d) + " om " + k.t;
    document.getElementById("bsamenvatting").textContent = tekst;
    document.getElementById("bmail").href =
      "mailto:" + MAIL + "?subject=" + encodeURIComponent("Afspraak " + lang(k.d) + " " + k.t) +
      "&body=" + encodeURIComponent(tekst);

    done.setAttribute("data-show", "true");
    done.scrollIntoView({ block: "start", behavior: "smooth" });
    send.textContent = "Afspraak klaargezet \u2713";

    if (window.faber && faber.kan()) {
      var kop = done.querySelector("h3");
      kop.textContent = "Bezig met versturen\u2026";
      faber.send("Afspraak", {
        dag: lang(k.d), datum: iso(k.d),
        tijd: k.t + " - " + plus20(k.t), duur: "20 minuten",
        naam: g("bnaam"), bedrijf: g("bbedrijf"), email: g("bemail"),
        onderwerp: onderwerp, toelichting: notitie
      }, function (verzonden) {
        if (!verzonden) return;
        kop.textContent = "Afspraak verstuurd";
        document.getElementById("bmail").style.display = "none";
      }, function () {
        kop.textContent = "Versturen lukte niet \u2014 mail het zelf";
        document.getElementById("bmail").style.display = "";
      });
    }
  });

  document.getElementById("breset").addEventListener("click", function () {
    form.reset();
    state = { day: null, time: null };
    document.querySelectorAll(".slot").forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
    renderTimes();
    renderSummary();
    done.setAttribute("data-show", "false");
    send.textContent = "Afspraak vastleggen";
  });
})();
