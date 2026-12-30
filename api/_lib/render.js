// Renders the full single-page site from the content object (server-side, so it's fast and SEO friendly).

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const hex = (v, d) => (/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(String(v || "").trim()) ? String(v).trim() : d);
const safeUrl = (u) => {
  u = String(u || "").trim();
  if (!u) return "";
  if (u.startsWith("/") && !u.startsWith("//")) return u;
  if (/^https?:\/\//i.test(u)) return u;
  return "";
};
const digits = (s) => String(s || "").replace(/[^\d]/g, "");
const social = (v, base) => {
  v = String(v || "").trim();
  if (!v) return "";
  if (/^https?:\/\//i.test(v)) return v;
  return base + v.replace(/^@/, "");
};
const nl2br = (s) => esc(s).replace(/\n/g, "<br>");
const items = (sec) => (sec && Array.isArray(sec.items) ? sec.items : []);

const I = {
  wa: `<svg viewBox="0 0 24 24" aria-hidden="true" class="ic"><path fill="currentColor" d="M12 2.2A9.8 9.8 0 0 0 3.6 17l-1.4 4.8 5-1.3A9.8 9.8 0 1 0 12 2.2zm0 17.8a8 8 0 0 1-4.1-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1 1 12 20zm4.4-6c-.2-.1-1.4-.7-1.7-.8-.2-.1-.4-.1-.5.1l-.8 1c-.1.2-.3.2-.5.1a6.5 6.5 0 0 1-3.2-2.8c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.5-.4h-.5a.9.9 0 0 0-.6.3 2.7 2.7 0 0 0-.9 2c0 1.2.9 2.4 1 2.5.1.2 1.7 2.7 4.2 3.7 1.6.7 2.2.7 3 .6.5-.1 1.4-.6 1.6-1.1.2-.6.2-1 .1-1.1l-.6-.3z"/></svg>`,
  phone: `<svg viewBox="0 0 24 24" aria-hidden="true" class="ic"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M5 3.5h3.2l1.6 4-2 1.3a10.5 10.5 0 0 0 5.4 5.4l1.3-2 4 1.6V17a2 2 0 0 1-2 2A15.5 15.5 0 0 1 3 5.5a2 2 0 0 1 2-2z"/></svg>`,
  mail: `<svg viewBox="0 0 24 24" aria-hidden="true" class="ic"><rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m4 7 8 6 8-6" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`,
  ig: `<svg viewBox="0 0 24 24" aria-hidden="true" class="ic"><rect x="3.5" y="3.5" width="17" height="17" rx="5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="17.2" cy="6.8" r="1.1" fill="currentColor"/></svg>`,
  fb: `<svg viewBox="0 0 24 24" aria-hidden="true" class="ic"><path fill="currentColor" d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4a21 21 0 0 0-2.3-.1c-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21z"/></svg>`,
  tt: `<svg viewBox="0 0 24 24" aria-hidden="true" class="ic"><path fill="currentColor" d="M16.6 3h-3v12.2a2.6 2.6 0 1 1-2.6-2.6c.3 0 .5 0 .8.1V9.6a5.7 5.7 0 1 0 4.8 5.6V9a7.3 7.3 0 0 0 4.2 1.3v-3A4.3 4.3 0 0 1 16.6 3z"/></svg>`,
  pin: `<svg viewBox="0 0 24 24" aria-hidden="true" class="ic"><path fill="none" stroke="currentColor" stroke-width="1.8" d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`,
  clock: `<svg viewBox="0 0 24 24" aria-hidden="true" class="ic"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  arrow: `<svg viewBox="0 0 24 24" aria-hidden="true" class="ic"><path d="M5 12h13m-5-5 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
};

function heading(tag, sec, id) {
  return `<${tag}${id ? ` id="${id}"` : ""} class="h2 reveal">${esc(sec.title)} ${sec.titleAccent ? `<em>${esc(sec.titleAccent)}</em>` : ""}</${tag}>`;
}

export function waLink(c, text) {
  const n = digits(c.contact?.whatsapp);
  const msg = encodeURIComponent(text || c.contact?.whatsappMessage || "");
  return n ? `https://wa.me/${n}${msg ? `?text=${msg}` : ""}` : "#contact";
}

function wordmark(c) {
  const b = c.brand || {};
  const logo = safeUrl(b.logo);
  if (logo) return `<img src="${esc(logo)}" alt="${esc(b.name)}" class="logo-img" height="44">`;
  return `<span class="wm"><span class="wm-top">${esc(b.wordmarkTop || b.name)}</span>${b.wordmarkBottom ? `<span class="wm-bot">${esc(b.wordmarkBottom)}</span>` : ""}</span>`;
}

function hero(c) {
  const h = c.hero || {};
  const imgs = (h.images || []).map(safeUrl).filter(Boolean).slice(0, 3);
  const balloons = [
    [8, 78, 70, "rose"], [64, 84, 46, "blush"], [-4, 60, 40, "cream"], [102, 92, 30, "plum"], [34, 92, 34, "cream"],
    [86, 66, 24, "rose"], [128, 80, 22, "blush"], [-14, 86, 26, "rose"],
  ];
  return `
<section class="hero" id="top">
  <div class="wrap hero-grid">
    <div class="hero-copy">
      <h1 class="h1 rise" style="--d:0ms">${esc(h.title)}${h.titleAccent ? ` <em>${esc(h.titleAccent)}</em>` : ""}</h1>
      <p class="lede rise" style="--d:90ms">${esc(h.subtitle)}</p>
      <div class="cta-row rise" style="--d:160ms">
        <a class="btn btn-primary" href="${esc(waLink(c))}" target="_blank" rel="noopener" data-wa>${I.wa}<span>${esc(h.primaryCta || "Book on WhatsApp")}</span></a>
        <a class="btn btn-ghost" href="#gallery"><span>${esc(h.secondaryCta || "See the gallery")}</span>${I.arrow}</a>
      </div>
      ${h.note ? `<p class="hero-note rise" style="--d:220ms">${esc(h.note)}</p>` : ""}
    </div>
    <div class="hero-art" aria-hidden="true">
      ${imgs
        .map(
          (src, i) =>
            `<figure class="arch arch-${i + 1}" style="--d:${120 + i * 110}ms"><img src="${esc(src)}" alt="" ${i === 1 ? 'fetchpriority="high"' : 'loading="eager"'} decoding="async"></figure>`
        )
        .join("")}
      <div class="garland">${balloons
        .map(([x, y, s, col], i) => `<i class="bl bl-${col}" style="--x:${x}%;--y:${y}%;--s:${s}px;--d:${380 + i * 55}ms"></i>`)
        .join("")}</div>
    </div>
  </div>
</section>`;
}

function gallery(c) {
  const g = c.gallery || {};
  const list = items(g).filter((it) => safeUrl(it.image));
  if (!g.show || !list.length) return "";
  const cats = [...new Set(list.map((i) => (i.category || "").trim()).filter(Boolean))];
  return `
<section class="sec" id="gallery" aria-labelledby="gallery-h">
  <div class="wrap">
    <div class="sec-head">
      ${heading("h2", g, "gallery-h")}
      <p class="count reveal">${list.length} ${list.length === 1 ? "setup" : "setups"}</p>
    </div>
    ${g.subtitle ? `<p class="sub reveal">${esc(g.subtitle)}</p>` : ""}
    ${cats.length > 1 ? `<div class="filters reveal" role="tablist" aria-label="Filter gallery">
      <button class="chip is-on" role="tab" aria-selected="true" data-filter="*">All</button>
      ${cats.map((ct) => `<button class="chip" role="tab" aria-selected="false" data-filter="${esc(ct)}">${esc(ct)}</button>`).join("")}
    </div>` : ""}
    <div class="grid">
      ${list
        .map(
          (it, i) => `<button class="tile reveal${it.wide ? " wide" : ""}" data-i="${i}" data-cat="${esc((it.category || "").trim())}" data-src="${esc(safeUrl(it.image))}" data-title="${esc(it.title)}" style="--d:${(i % 3) * 60}ms" aria-label="View ${esc(it.title || "photo")}">
        <img src="${esc(safeUrl(it.image))}" alt="${esc(it.title || "Balloon setup")}" loading="lazy" decoding="async">
        ${it.title ? `<span class="cap">${esc(it.title)}</span>` : ""}
      </button>`
        )
        .join("")}
    </div>
  </div>
</section>`;
}

function services(c) {
  const s = c.services || {};
  if (!s.show || !items(s).length) return "";
  return `
<section class="sec sec-tint" id="services" aria-labelledby="services-h">
  <div class="wrap svc-grid">
    <div class="svc-intro">
      ${heading("h2", s, "services-h")}
      ${s.subtitle ? `<p class="sub reveal">${esc(s.subtitle)}</p>` : ""}
      <a class="btn btn-primary reveal" href="${esc(waLink(c))}" target="_blank" rel="noopener" data-wa>${I.wa}<span>Ask for a quote</span></a>
    </div>
    <ul class="svc-list">
      ${items(s)
        .map((it) => {
          const img = safeUrl(it.image);
          const msg = `Hi ${c.brand?.name || ""}! I'm interested in ${it.title}.`;
          return `<li class="svc reveal">
          <div class="svc-text"><h3>${esc(it.title)}</h3><p>${esc(it.text)}</p>
          <a class="link" href="${esc(waLink(c, msg))}" target="_blank" rel="noopener" data-wa-text="${esc(msg)}">Ask about this ${I.arrow}</a></div>
          ${img ? `<div class="svc-img"><img src="${esc(img)}" alt="" loading="lazy" decoding="async"></div>` : `<div class="svc-img svc-img-empty" aria-hidden="true"><i></i><i></i><i></i></div>`}
        </li>`;
        })
        .join("")}
    </ul>
  </div>
</section>`;
}

function steps(c) {
  const s = c.steps || {};
  if (!s.show || !items(s).length) return "";
  const words = ["First", "Then", "On the day", "After", "Finally"];
  return `
<section class="sec" id="how" aria-labelledby="how-h">
  <div class="wrap">
    ${heading("h2", s, "how-h")}
    <ol class="steps">
      ${items(s)
        .map((it, i) => `<li class="step reveal" style="--d:${i * 80}ms"><span class="step-word">${esc(words[i] || "")}</span><h3>${esc(it.title)}</h3><p>${esc(it.text)}</p></li>`)
        .join("")}
    </ol>
  </div>
</section>`;
}

function packages(c) {
  const p = c.packages || {};
  if (!p.show || !items(p).length) return "";
  return `
<section class="sec sec-tint" id="packages" aria-labelledby="packages-h">
  <div class="wrap">
    ${heading("h2", p, "packages-h")}
    ${p.subtitle ? `<p class="sub reveal">${esc(p.subtitle)}</p>` : ""}
    <div class="pkgs">
      ${items(p)
        .map((it, i) => {
          const msg = `Hi ${c.brand?.name || ""}! I'd like to ask about the ${it.name} package.`;
          return `<div class="pkg reveal${it.highlight ? " pkg-hi" : ""}" style="--d:${i * 70}ms">
        <h3>${esc(it.name)}</h3><p class="price">${esc(it.price)}</p>
        <ul>${String(it.features || "").split("\n").filter((x) => x.trim()).map((f) => `<li>${esc(f)}</li>`).join("")}</ul>
        <a class="btn ${it.highlight ? "btn-primary" : "btn-ghost"}" href="${esc(waLink(c, msg))}" target="_blank" rel="noopener" data-wa-text="${esc(msg)}">${I.wa}<span>Enquire</span></a>
      </div>`;
        })
        .join("")}
    </div>
  </div>
</section>`;
}

function testimonials(c) {
  const t = c.testimonials || {};
  const list = items(t).filter((x) => x.quote);
  if (!t.show || !list.length) return "";
  return `
<section class="sec" id="reviews" aria-labelledby="reviews-h">
  <div class="wrap">
    ${heading("h2", t, "reviews-h")}
    <div class="quotes">
      ${list
        .map((q, i) => `<figure class="quote reveal" style="--d:${i * 70}ms"><blockquote>“${esc(q.quote)}”</blockquote><figcaption><strong>${esc(q.name)}</strong>${q.event ? ` · ${esc(q.event)}` : ""}</figcaption></figure>`)
        .join("")}
    </div>
  </div>
</section>`;
}

function planner(c) {
  const p = c.planner || {};
  if (!p.show) return "";
  return `
<div class="planner reveal" id="planner">
  <h3 class="h3">${esc(p.title)} <em>${esc(p.titleAccent)}</em></h3>
  ${p.subtitle ? `<p class="planner-sub">${esc(p.subtitle)}</p>` : ""}
  <form id="plan-form">
    <fieldset>
      <legend>Occasion</legend>
      <div class="opts">${(p.occasions || []).map((o, i) => `<label class="opt"><input type="radio" name="occasion" value="${esc(o)}"${i === 0 ? " checked" : ""}><span>${esc(o)}</span></label>`).join("")}</div>
    </fieldset>
    <fieldset>
      <legend>Colours <span class="hint">pick up to 4</span></legend>
      <div class="swatches">${(p.colours || []).map((col) => `<label class="sw" title="${esc(col.name)}"><input type="checkbox" name="colour" value="${esc(col.name)}" data-hex="${esc(hex(col.hex, "#dddddd"))}"><span style="--c:${esc(hex(col.hex, "#dddddd"))}"></span><b>${esc(col.name)}</b></label>`).join("")}</div>
      <div class="preview" aria-hidden="true"><div class="pv-stage"><div class="pv-arch"><span id="pv-name">Your name</span></div><div class="pv-garland" id="pv-garland"></div></div></div>
    </fieldset>
    <fieldset>
      <legend>Size</legend>
      <div class="sizes">${(p.sizes || []).map((s, i) => `<label class="size"><input type="radio" name="size" value="${esc(s.name)}"${i === 1 || (p.sizes || []).length === 1 ? " checked" : ""}><span><b>${esc(s.name)}</b><small>${esc(s.text)}</small></span></label>`).join("")}</div>
    </fieldset>
    <div class="fields">
      <label class="fld"><span>Your name</span><input name="name" required maxlength="100" autocomplete="name" placeholder="e.g. Sara…"></label>
      <label class="fld"><span>Name / age on the backdrop</span><input name="backdrop" placeholder="e.g. Adali turns 1…"></label>
      <label class="fld"><span>WhatsApp number</span><input required type="tel" name="phone" autocomplete="tel" maxlength="25" pattern="[+]?[0-9 ]{7,24}" placeholder="+61 400 000 000"></label>
      <label class="fld"><span>Event date</span><input name="date" required type="date"></label>
      <label class="fld"><span>Suburb or venue</span><input name="venue" autocomplete="address-level2" placeholder="e.g. Community hall…"></label>
      <label class="fld fld-full"><span>Anything else?</span><textarea name="notes" rows="3" placeholder="Theme, inspiration, indoor/outdoor…"></textarea></label>
    </div>
    <button class="btn btn-primary btn-wide" type="submit">${I.wa}<span>Send enquiry on WhatsApp</span></button>
    <p class="form-note">Submitting saves your enquiry and contact details before opening WhatsApp. Tap Send there to finish. Booking requires confirmation.</p>
  </form>
</div>`;
}

function contact(c) {
  const k = c.contact || {};
  const s = c.contactSection || {};
  const tel = digits(k.phone);
  const rows = [
    k.whatsapp && `<a class="crow" href="${esc(waLink(c))}" target="_blank" rel="noopener" data-wa>${I.wa}<span><small>WhatsApp</small>${esc(k.whatsapp)}</span></a>`,
    k.phone && `<a class="crow" href="tel:${String(k.phone).trim().startsWith("+") ? "+" : ""}${tel}">${I.phone}<span><small>Call</small>${esc(k.phone)}</span></a>`,
    k.email && `<a class="crow" href="mailto:${esc(k.email)}">${I.mail}<span><small>Email</small>${esc(k.email)}</span></a>`,
    k.instagram && `<a class="crow" href="${esc(social(k.instagram, "https://instagram.com/"))}" target="_blank" rel="noopener">${I.ig}<span><small>Instagram</small>${esc(String(k.instagram).replace(/^https?:\/\/(www\.)?instagram\.com\//, "@").replace(/\/$/, ""))}</span></a>`,
    k.area && `<div class="crow">${I.pin}<span><small>Service area</small>${esc(k.area)}</span></div>`,
    k.hours && `<div class="crow">${I.clock}<span><small>Hours</small>${esc(k.hours)}</span></div>`,
  ].filter(Boolean);
  return `
<section class="sec sec-plum" id="contact" aria-labelledby="contact-h">
  <div class="wrap contact-grid">
    <div class="contact-info">
      ${heading("h2", s, "contact-h")}
      ${s.subtitle ? `<p class="sub reveal">${esc(s.subtitle)}</p>` : ""}
      <a class="btn btn-light reveal" href="${esc(waLink(c))}" target="_blank" rel="noopener" data-wa>${I.wa}<span>Chat on WhatsApp</span></a>
      <div class="crows reveal">${rows.join("")}</div>
    </div>
    ${planner(c)}
  </div>
</section>`;
}

function faq(c) {
  const f = c.faq || {};
  if (!f.show || !items(f).length) return "";
  return `
<section class="sec" id="faq" aria-labelledby="faq-h">
  <div class="wrap faq-wrap">
    ${heading("h2", f, "faq-h")}
    <div class="faqs">
      ${items(f).map((q) => `<details class="faq reveal"><summary><span>${esc(q.q)}</span><i aria-hidden="true"></i></summary><p>${nl2br(q.a)}</p></details>`).join("")}
    </div>
  </div>
</section>`;
}

function footer(c) {
  const k = c.contact || {};
  const socials = [
    k.instagram && `<a href="${esc(social(k.instagram, "https://instagram.com/"))}" target="_blank" rel="noopener" aria-label="Instagram">${I.ig}</a>`,
    k.facebook && `<a href="${esc(social(k.facebook, "https://facebook.com/"))}" target="_blank" rel="noopener" aria-label="Facebook">${I.fb}</a>`,
    k.tiktok && `<a href="${esc(social(k.tiktok, "https://www.tiktok.com/@"))}" target="_blank" rel="noopener" aria-label="TikTok">${I.tt}</a>`,
  ].filter(Boolean);
  return `
<footer class="foot">
  <div class="wrap foot-grid">
    <a href="#top" class="brand" aria-label="${esc(c.brand?.name)} home">${wordmark(c)}</a>
    <p>${esc(c.footer?.text)}</p>
    ${socials.length ? `<div class="socials">${socials.join("")}</div>` : ""}
  </div>
  <div class="wrap foot-base"><span>© ${new Date().getFullYear()} ${esc(c.brand?.name)}</span></div>
</footer>`;
}

export function renderPage(c) {
  const t = c.theme || {};
  const seo = c.seo || {};
  const nav = [
    c.gallery?.show && ["#gallery", "Gallery"],
    c.services?.show && ["#services", "Services"],
    c.steps?.show && ["#how", "How it works"],
    c.packages?.show && ["#packages", "Packages"],
    c.faq?.show && ["#faq", "FAQ"],
    ["#contact", "Contact"],
  ].filter(Boolean);
  const og = safeUrl(seo.ogImage);
  const lb = items(c.gallery).filter((it) => safeUrl(it.image)).map((it) => ({ src: safeUrl(it.image), title: it.title || "", cat: it.category || "" }));
  const phoneDigits = digits(c.contact?.phone);

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(seo.title || c.brand?.name)}</title>
<meta name="description" content="${esc(seo.description)}">
<meta name="theme-color" content="${esc(hex(t.paper, "#fdf9f8"))}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(seo.title || c.brand?.name)}">
<meta property="og:description" content="${esc(seo.description)}">
${og ? `<meta property="og:image" content="${esc(og)}">` : ""}
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600&family=Playfair+Display:ital,wght@0,500;0,600;1,500;1,600&display=swap">
<link rel="stylesheet" href="/assets/site.css?v=4">
<style>:root{--plum:${hex(t.plum, "#4a1f35")};--rose:${hex(t.rose, "#9c4f74")};--blush:${hex(t.blush, "#f6e4ea")};--paper:${hex(t.paper, "#fdf9f8")}}</style>
<script>document.documentElement.classList.add('js')</script>
<script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: c.brand?.name,
    description: seo.description,
    telephone: c.contact?.phone || undefined,
    email: c.contact?.email || undefined,
    areaServed: c.contact?.area || undefined,
    image: og || undefined,
  }).replace(/</g, "\\u003c")}</script>
</head>
<body data-wa="${esc(digits(c.contact?.whatsapp))}" data-brand="${esc(c.brand?.name)}">
<a class="skip" href="#main">Skip to content</a>
<header class="top" id="site-top">
  <div class="wrap top-row">
    <a href="#top" class="brand" aria-label="${esc(c.brand?.name)} home">${wordmark(c)}</a>
    <nav class="nav" id="nav" aria-label="Main">
      ${nav.map(([h, l]) => `<a href="${h}">${l}</a>`).join("")}
    </nav>
    <div class="top-actions">
      <a class="btn btn-primary btn-sm" href="${esc(waLink(c))}" target="_blank" rel="noopener" data-wa>${I.wa}<span>WhatsApp</span></a>
      <button class="menu-btn" id="menu-btn" aria-label="Open menu" aria-expanded="false" aria-controls="nav"><i></i><i></i></button>
    </div>
  </div>
</header>
<main id="main">
${hero(c)}
${gallery(c)}
${services(c)}
${steps(c)}
${packages(c)}
${testimonials(c)}
${faq(c)}
${contact(c)}
</main>
${footer(c)}

<a class="fab" href="${esc(waLink(c))}" target="_blank" rel="noopener" data-wa aria-label="Chat on WhatsApp">${I.wa}</a>
<nav class="dock" aria-label="Quick contact">
  <a href="${esc(waLink(c))}" target="_blank" rel="noopener" data-wa class="dock-wa">${I.wa}<span>WhatsApp</span></a>
  ${phoneDigits ? `<a href="tel:${String(c.contact.phone).trim().startsWith("+") ? "+" : ""}${phoneDigits}">${I.phone}<span>Call</span></a>` : `<a href="#contact">${I.mail}<span>Contact</span></a>`}
</nav>

<div class="lb" id="lb" role="dialog" aria-modal="true" aria-label="Photo viewer" hidden>
  <button class="lb-x" data-lb="close" aria-label="Close">×</button>
  <button class="lb-nav lb-prev" data-lb="prev" aria-label="Previous photo">‹</button>
  <figure class="lb-fig"><img id="lb-img" alt=""><figcaption><span><b id="lb-title"></b><small id="lb-cat"></small></span>
  <a class="btn btn-light btn-sm" id="lb-wa" target="_blank" rel="noopener">${I.wa}<span>Ask about this design</span></a></figcaption></figure>
  <button class="lb-nav lb-next" data-lb="next" aria-label="Next photo">›</button>
</div>
<script id="lb-data" type="application/json">${JSON.stringify(lb).replace(/</g, "\\u003c")}</script>
<script src="/assets/site.js?v=5" defer></script>
</body>
</html>`;
}
