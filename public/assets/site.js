(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const WA = document.body.dataset.wa || "";
  const BRAND = document.body.dataset.brand || "";
  const waUrl = (text) => (WA ? `https://wa.me/${WA}?text=${encodeURIComponent(text)}` : "#contact");

  // header shadow
  const top = $("#site-top");
  const onScroll = () => top.classList.toggle("scrolled", scrollY > 8);
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  // mobile menu
  const nav = $("#nav"), mb = $("#menu-btn");
  const setMenu = (o) => { nav.classList.toggle("open", o); mb.setAttribute("aria-expanded", o); };
  mb && mb.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
  $$("#nav a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
  addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });

  // reveal on scroll
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    $$(".reveal").forEach((el) => io.observe(el));
  } else $$(".reveal").forEach((el) => el.classList.add("in"));

  // gallery filter
  $$(".chip[data-filter]").forEach((ch) =>
    ch.addEventListener("click", () => {
      const f = ch.dataset.filter;
      $$(".chip[data-filter]").forEach((c) => { const on = c === ch; c.classList.toggle("is-on", on); c.setAttribute("aria-selected", on); });
      $$(".tile").forEach((t) => { const show = f === "*" || t.dataset.cat === f; t.classList.toggle("is-hidden", !show); if (show) t.classList.add("in"); });
    })
  );

  // lightbox
  const lb = $("#lb");
  let data = [];
  try { data = JSON.parse($("#lb-data").textContent); } catch {}
  let cur = 0, lastFocus = null;
  const visible = () => $$(".tile").filter((t) => !t.classList.contains("is-hidden")).map((t) => +t.dataset.i);
  const show = (i) => {
    const d = data[i]; if (!d) return;
    cur = i;
    const img = $("#lb-img");
    img.style.opacity = 0;
    img.onload = () => (img.style.opacity = 1);
    img.src = d.src; img.alt = d.title;
    $("#lb-title").textContent = d.title;
    $("#lb-cat").textContent = d.cat;
    $("#lb-wa").href = waUrl(`Hi ${BRAND}! I love the "${d.title}" setup from your gallery. Is it available for my event?`);
  };
  const open = (i) => {
    lastFocus = document.activeElement;
    lb.hidden = false; document.body.style.overflow = "hidden";
    requestAnimationFrame(() => lb.classList.add("open"));
    show(i); $(".lb-x").focus();
  };
  const close = () => {
    lb.classList.remove("open"); document.body.style.overflow = "";
    setTimeout(() => (lb.hidden = true), 180);
    lastFocus && lastFocus.focus();
  };
  const step = (n) => { const v = visible(); const k = v.indexOf(cur); show(v[(k + n + v.length) % v.length]); };
  $$(".tile").forEach((t) => t.addEventListener("click", () => open(+t.dataset.i)));
  lb.addEventListener("click", (e) => {
    const a = e.target.closest("[data-lb]");
    if (a) { a.dataset.lb === "close" ? close() : step(a.dataset.lb === "next" ? 1 : -1); }
    else if (e.target === lb) close();
  });
  addEventListener("keydown", (e) => {
    if (lb.hidden) return;
    if (e.key === "Escape") close();
    if (e.key === "ArrowRight") step(1);
    if (e.key === "ArrowLeft") step(-1);
    if (e.key === "Tab") { const f = $$("button, a[href]", lb); const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } }
  });
  let sx = 0;
  lb.addEventListener("touchstart", (e) => (sx = e.touches[0].clientX), { passive: true });
  lb.addEventListener("touchend", (e) => { const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1); });

  // planner: live garland preview + WhatsApp message
  const form = $("#plan-form");
  if (form) {
    const g = $("#pv-garland"), nameEl = $("#pv-name");
    const spots = [[76, 126, 48], [62, 96, 34], [80, 74, 30], [95, 52, 26], [116, 34, 22], [138, 26, 16], [52, 136, 30], [104, 138, 28], [190, 128, 42], [172, 140, 24], [204, 102, 26], [64, 66, 18]];
    const fallback = ["#efe3cf", "#f2b8c6", "#ffffff"];
    spots.forEach(([x, y, s]) => { const i = document.createElement("i"); i.style.cssText = `left:${x}px;top:${y}px;width:${s}px;height:${s}px`; g.appendChild(i); });
    const paint = () => {
      const cols = $$('input[name="colour"]:checked', form).map((c) => c.dataset.hex);
      const use = cols.length ? cols : fallback;
      $$("i", g).forEach((b, k) => { b.style.background = use[k % use.length]; b.style.transform = "scale(.85)"; setTimeout(() => (b.style.transform = ""), 120 + k * 25); });
      nameEl.textContent = form.backdrop.value.trim() || "Your name";
    };
    form.addEventListener("change", (e) => {
      if (e.target.name === "colour") {
        const on = $$('input[name="colour"]:checked', form);
        if (on.length > 4) e.target.checked = false;
      }
      paint();
    });
    form.backdrop.addEventListener("input", paint);
    paint();
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const v = (n) => (form[n] && form[n].value ? form[n].value.trim() : "");
      const pick = (n) => { const el = $(`input[name="${n}"]:checked`, form); return el ? el.value : ""; };
      const cols = $$('input[name="colour"]:checked', form).map((c) => c.value).join(", ");
      if(v("phone").replace(/\D/g,"").length<7 || !v("name")) return alert("Enter your name and phone number.");
      let date = v("date");
      if (date) { try { date = new Date(date + "T00:00").toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" }); } catch {} }
      const lines = [
        `Hi ${BRAND}! I'd like to enquire about a setup.`,
        "",
        v("name") && `Name: ${v("name")}`,
        "Phone: "+v("phone"),
        pick("occasion") && `Occasion: ${pick("occasion")}`,
        date && `Date: ${date}`,
        v("venue") && `Suburb / venue: ${v("venue")}`,
        pick("size") && `Size: ${pick("size")}`,
        cols && `Colours: ${cols}`,
        v("backdrop") && `On the backdrop: ${v("backdrop")}`,
        v("notes") && `Notes: ${v("notes")}`,
      ].filter((x) => x !== false && x !== "");
      const details=lines.join("\n");
      if(!WA) return alert("WhatsApp number unavailable");
      if(details.length>3000) return alert("Please shorten your notes.");
      const button=form.querySelector('button[type=submit]');
      if(button.disabled) return;
      button.disabled=true;
      let message=details;
      try {
        const response=await fetch('/api/orders',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({customer:v('name'),phone:v('phone'),event_date:v('date'),details}),
          signal:AbortSignal.timeout(10000)});
        if(!response.ok) throw Error();
        message+="\nReference: "+(await response.json()).id;
      } catch {
        if(!confirm("We couldn't verify that your enquiry was saved. Continue directly to WhatsApp?")) return;
      } finally { button.disabled=false; }
      location.assign(waUrl(message));
    });
  }
})();
