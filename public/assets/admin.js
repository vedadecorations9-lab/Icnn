(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const TOKEN_KEY = "icon_admin_token";
  let token = localStorage.getItem(TOKEN_KEY) || "";
  function drawOrders(){
    const panel=$("#panel"), list=h("div"), day=h("input",{type:"date","aria-label":"Filter date"});
    const field=h("select",{"aria-label":"Date type"},h("option",{value:"ordered_on"},"Order date · newest first"),h("option",{value:"event_date"},"Event date · earliest first"));
    const btn=(label,onclick)=>h("button",{class:"b b-ghost",onclick},label);
    let offset=0,version=0;
    async function request(path,change){
      const r=await fetch('/api/orders'+path,{method:change?'PATCH':'GET',
        headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(change)});
      if(!r.ok) throw Error();
      return r.json();
    }
    async function load(next=0){
      const n=++version;
      offset=next;
      list.textContent="Loading…";
      try{
        const rows=await request('?'+new URLSearchParams({day:day.value,field:field.value,offset}));
        if(n!==version)return;
        list.textContent=rows.length?'':'No orders found.';
        for(const row of rows.slice(0,50)){
          function toggle(key,label){
            return btn(label,async e=>{
              e.currentTarget.disabled=true;
              try{await request('',{id:row.id,field:key,value:!row[key]})}
              catch{alert("Update failed. Check the order before retrying.")}
              if(n===version)load(offset);
            });
          }
          list.append(h('article',{style:'border:1px solid #ddd;border-radius:14px;padding:18px;margin:16px 0;overflow-wrap:anywhere'},
            h('h3',{},row.customer+' · '+row.phone),
            h('p',{},'Received '+row.ordered_on+' • Event '+row.event_date),
            h('small',{},row.id),h('p',{style:'white-space:pre-wrap'},row.details),
            h('strong',{},(row.confirmed?'Confirmed':'Enquiry')+' · '+(row.paid?'Paid':'Pending')),
            h('div',{},toggle('confirmed',row.confirmed?'Reopen enquiry':'Confirm booking'),toggle('paid',row.paid?'Mark pending':'Mark paid'))));
        }
        if(offset)list.append(btn('Previous',()=>load(offset-50)));
        if(rows.length>50)list.append(btn('Next',()=>load(offset+50)));
      }catch{if(n===version)list.textContent="Could not load orders. Check Supabase settings and sign in again."}
    }
    field.onchange=day.onchange=()=>load();
    panel.replaceChildren(h('h2',{},'Orders'),h('p',{},'Planner submissions • Brisbane dates • Verify WhatsApp and payment manually.'),
      field,day,btn('All dates',()=>{day.value='';load()}),btn('Refresh',()=>load(offset)),list);
    load();
  }
  let content = null, storage = "local", dirty = false, tab = "business";

  // ---------- helpers ----------
  function h(tag, attrs = {}, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (k === "class") el.className = v;
      else if (k === "style") el.style.cssText = v;
      else if (k === "value") el.value = v;
      else if (k === "checked") el.checked = !!v;
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) el.append(k.nodeType ? k : document.createTextNode(k));
    return el;
  }
  const get = (p) => p.split(".").reduce((o, k) => (o == null ? undefined : o[k]), content);
  const set = (p, v) => { const ks = p.split("."); let o = content; ks.slice(0, -1).forEach((k) => (o = o[k] ??= {})); o[ks.at(-1)] = v; markDirty(); };
  const toast = (msg, bad) => { const t = $("#toast"); t.textContent = msg; t.classList.toggle("bad", !!bad); t.classList.add("show"); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove("show"), 3600); };
  function markDirty() { dirty = true; $("#save").disabled = false; $("#status").textContent = "Unsaved changes"; }
  addEventListener("beforeunload", (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });

  async function api(path, opts = {}) {
    const r = await fetch(path, { ...opts, headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(opts.headers || {}) } });
    let data = {};
    try { data = await r.json(); } catch {}
    if (r.status === 401 && path !== "/api/login") { showLogin("Your session ended. Please log in again."); throw new Error("auth"); }
    if (!r.ok) throw new Error(data.error || `Error ${r.status}`);
    return data;
  }

  // ---------- image upload (compressed in the browser) ----------
  const toB64 = (blob) => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(",")[1]); fr.onerror = rej; fr.readAsDataURL(blob); });
  async function compress(file) {
    if (/gif|svg/.test(file.type)) return { blob: file, type: file.type };
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("Couldn't read that image")); i.src = url; });
      let max = 2000, q = 0.85, blob, type;
      const webp = document.createElement("canvas").toDataURL("image/webp").startsWith("data:image/webp");
      for (let tries = 0; tries < 5; tries++) {
        const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
        const ctx = c.getContext("2d");
        if (file.type === "image/png" && !webp) { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); }
        ctx.drawImage(img, 0, 0, c.width, c.height);
        type = webp ? "image/webp" : "image/jpeg";
        blob = await new Promise((r) => c.toBlob(r, type, q));
        if (blob && blob.size < 3.5 * 1024 * 1024) break;
        max *= 0.8; q -= 0.08;
      }
      return { blob, type: blob.type || type };
    } finally { URL.revokeObjectURL(url); }
  }
  async function upload(file) {
    if (!/^image\//.test(file.type)) throw new Error(`${file.name} isn't an image`);
    const { blob, type } = await compress(file);
    const data = await toB64(blob);
    const r = await api("/api/upload", { method: "POST", body: JSON.stringify({ name: file.name, type, data }) });
    return r.url;
  }
  function pickFiles(multiple) {
    return new Promise((res) => {
      const i = h("input", { type: "file", accept: "image/*", ...(multiple ? { multiple: true } : {}), style: "display:none" });
      i.onchange = () => { res([...i.files]); i.remove(); };
      document.body.append(i); i.click();
    });
  }

  // ---------- field builders ----------
  function fText(path, label, o = {}) {
    const input = o.area
      ? h("textarea", { rows: o.rows || 3, oninput: (e) => set(path, e.target.value) })
      : h("input", { type: "text", placeholder: o.ph || "", inputmode: o.inputmode, oninput: (e) => set(path, e.target.value) });
    input.value = get(path) ?? "";
    return h("label", { class: "f" + (o.full || o.area ? " full" : "") }, h("span", {}, label), input, o.hint && h("small", {}, o.hint));
  }
  function fToggle(path, label) {
    return h("label", { class: "toggle f full" }, h("input", { type: "checkbox", checked: !!get(path), onchange: (e) => set(path, e.target.checked) }), h("i"), label);
  }
  function fColor(path, label) {
    const txt = h("input", { type: "text", value: get(path) || "", oninput: (e) => { if (/^#[0-9a-f]{6}$/i.test(e.target.value)) { pick.value = e.target.value; set(path, e.target.value); } } });
    const pick = h("input", { type: "color", value: get(path) || "#000000", oninput: (e) => { txt.value = e.target.value; set(path, e.target.value); } });
    return h("label", { class: "f" }, h("span", {}, label), h("div", { class: "color" }, pick, txt));
  }
  function imageControl(getV, setV, label, hint) {
    const thumb = h("div", { class: "thumb" });
    const paint = () => { const v = getV(); thumb.style.backgroundImage = v ? `url("${v}")` : ""; thumb.textContent = v ? "" : "No image"; rm.hidden = !v; };
    const btn = h("button", { type: "button", class: "b b-ghost b-sm", onclick: async () => {
      const [file] = await pickFiles(false); if (!file) return;
      btn.disabled = true; btn.textContent = "Uploading…";
      try { setV(await upload(file)); paint(); toast("Image uploaded. Remember to save."); } catch (e) { if (e.message !== "auth") toast(e.message, true); }
      btn.disabled = false; btn.textContent = "Upload image";
    } }, "Upload image");
    const rm = h("button", { type: "button", class: "b b-link b-sm", onclick: () => { setV(""); paint(); } }, "Remove");
    paint();
    return h("div", { class: "f full" }, label && h("span", {}, label), h("div", { class: "img-field" }, thumb, h("div", {}, h("div", { class: "img-actions" }, btn, rm), hint && h("small", {}, hint))));
  }
  const fImage = (path, label, hint) => imageControl(() => get(path), (v) => set(path, v), label, hint);

  function fStrings(path, label, hint) {
    const wrap = h("div", { class: "chips" });
    const draw = () => {
      const arr = get(path) || [];
      wrap.replaceChildren(
        ...arr.map((s, i) => h("span", { class: "chipx" },
          h("input", { value: s, oninput: (e) => { arr[i] = e.target.value; set(path, arr); } }),
          h("button", { type: "button", "aria-label": "Remove", onclick: () => { arr.splice(i, 1); set(path, arr); draw(); } }, "×"))),
        h("button", { type: "button", class: "b b-ghost b-sm", onclick: () => { arr.push("New"); set(path, arr); draw(); wrap.querySelectorAll("input")[arr.length - 1]?.select(); } }, "+ Add")
      );
    };
    draw();
    return h("div", { class: "f full" }, h("span", {}, label), wrap, hint && h("small", {}, hint));
  }

  // generic list of objects
  function fList(path, cfg) {
    const box = h("div");
    const draw = () => {
      const arr = get(path) || [];
      box.replaceChildren(
        ...arr.map((item, i) => {
          const move = (d) => { const j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; set(path, arr); draw(); };
          const fields = cfg.fields.map(([k, type, label, o = {}]) => {
            const p = `${path}.${i}.${k}`;
            if (type === "text") return fText(p, label, o);
            if (type === "area") return fText(p, label, { ...o, area: true });
            if (type === "image") return fImage(p, label);
            if (type === "color") return fColor(p, label);
            if (type === "toggle") return fToggle(p, label);
          });
          return h("div", { class: "list-item" },
            h("div", { class: "li-head" }, h("b", {}, item[cfg.labelKey] || cfg.itemName),
              h("div", { class: "li-tools" },
                h("button", { type: "button", class: "b b-icon", title: "Move up", "aria-label": "Move up", onclick: () => move(-1) }, "↑"),
                h("button", { type: "button", class: "b b-icon", title: "Move down", "aria-label": "Move down", onclick: () => move(1) }, "↓"),
                h("button", { type: "button", class: "b b-danger b-sm", onclick: () => { if (confirm(`Delete this ${cfg.itemName.toLowerCase()}?`)) { arr.splice(i, 1); set(path, arr); draw(); } } }, "Delete"))),
            h("div", { class: "fgrid" }, fields));
        }),
        h("button", { type: "button", class: "b b-ghost", onclick: () => { arr.push(structuredClone(cfg.blank)); set(path, arr); draw(); } }, `+ Add ${cfg.itemName.toLowerCase()}`)
      );
    };
    draw();
    return box;
  }

  // gallery editor with bulk upload + drag to reorder
  function fGallery() {
    const path = "gallery.items";
    const grid = h("div", { class: "gal" });
    const prog = h("div", { class: "progress", "aria-live": "polite" });
    const cats = h("datalist", { id: "cats" });
    let dragFrom = -1;
    const draw = () => {
      const arr = get(path) || [];
      cats.replaceChildren(...[...new Set(arr.map((x) => x.category).filter(Boolean))].map((c) => h("option", { value: c })));
      grid.replaceChildren(...arr.map((it, i) => {
        const move = (d) => { const j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; set(path, arr); draw(); };
        const card = h("div", { class: "gi", draggable: "true",
          ondragstart: () => { dragFrom = i; card.classList.add("drag"); },
          ondragend: () => card.classList.remove("drag"),
          ondragover: (e) => { if (dragFrom >= 0) { e.preventDefault(); card.classList.add("over"); } },
          ondragleave: () => card.classList.remove("over"),
          ondrop: (e) => { e.preventDefault(); card.classList.remove("over"); if (dragFrom < 0 || dragFrom === i) return; const [m] = arr.splice(dragFrom, 1); arr.splice(i, 0, m); dragFrom = -1; set(path, arr); draw(); } },
          h("div", { class: "gi-img", style: `background-image:url("${it.image}")` }, h("span", { class: "pos" }, String(i + 1))),
          h("div", { class: "gi-body" },
            h("input", { value: it.title || "", placeholder: "Caption, e.g. Teddy bear picnic…", "aria-label": "Caption", oninput: (e) => { it.title = e.target.value; set(path, arr); } }),
            h("input", { value: it.category || "", placeholder: "Category, e.g. Birthdays…", list: "cats", "aria-label": "Category", oninput: (e) => { it.category = e.target.value; set(path, arr); } }),
            h("div", { class: "gi-row" },
              h("label", {}, h("input", { type: "checkbox", checked: !!it.wide, onchange: (e) => { it.wide = e.target.checked; set(path, arr); } }), "Wide"),
              h("div", { class: "li-tools" },
                h("button", { type: "button", class: "b b-icon", "aria-label": "Move earlier", title: "Move earlier", onclick: () => move(-1) }, "←"),
                h("button", { type: "button", class: "b b-icon", "aria-label": "Move later", title: "Move later", onclick: () => move(1) }, "→"),
                h("button", { type: "button", class: "b b-danger b-sm", onclick: () => { if (confirm("Remove this photo from the gallery?")) { arr.splice(i, 1); set(path, arr); draw(); } } }, "Delete")))));
        return card;
      }));
    };
    const addFiles = async (files) => {
      files = files.filter((f) => /^image\//.test(f.type));
      if (!files.length) return;
      const arr = get(path) || [];
      let done = 0;
      for (const f of files) {
        prog.textContent = `Uploading ${done + 1} of ${files.length}…`;
        try {
          const url = await upload(f);
          arr.unshift({ image: url, title: f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "), category: "", wide: false });
          set(path, arr); draw(); done++;
        } catch (e) { if (e.message === "auth") return; toast(e.message, true); }
      }
      prog.textContent = done ? `${done} photo${done > 1 ? "s" : ""} added. Add captions, then press Save changes.` : "";
    };
    const drop = h("div", { class: "drop",
      ondragover: (e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); drop.classList.add("over"); } },
      ondragleave: () => drop.classList.remove("over"),
      ondrop: (e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); drop.classList.remove("over"); addFiles([...e.dataTransfer.files]); } },
      h("button", { type: "button", class: "b b-primary", onclick: async () => addFiles(await pickFiles(true)) }, "+ Add photos"),
      h("p", {}, "Choose several at once, or drag photos here. They're resized automatically. Drag cards to reorder."), prog);
    draw();
    return h("div", {}, drop, cats, grid);
  }

  // ---------- schema ----------
  const sec = (key, extra = []) => [fToggle(`${key}.show`, "Show this section"), fText(`${key}.title`, "Heading"), fText(`${key}.titleAccent`, "Heading (italic part)"), ...extra];
  const TABS = [
    { id: "orders", label: "Orders" },
    { id: "business", label: "Business & contact", lead: "Your name, logo and how customers reach you.", cards: () => [
      ["Brand", [fText("brand.name", "Business name"), fText("brand.tagline", "Short tagline"), fText("brand.wordmarkTop", "Text logo: large line"), fText("brand.wordmarkBottom", "Text logo: small line"),
        fImage("brand.logo", "Logo image (optional)", "If you upload a logo it replaces the text logo. A transparent PNG works best.")]],
      ["WhatsApp & contact", [fText("contact.whatsapp", "WhatsApp number", { hint: "Include country code, e.g. +61 400 000 000 or +91 98765 43210", inputmode: "tel" }), fText("contact.phone", "Phone number (for Call buttons)", { inputmode: "tel" }),
        fText("contact.whatsappMessage", "Default WhatsApp message", { area: true, rows: 2 }), fText("contact.email", "Email", { inputmode: "email" }), fText("contact.area", "Service area"), fText("contact.hours", "Hours")]],
      ["Social media", [fText("contact.instagram", "Instagram", { ph: "@icondecorations or full link" }), fText("contact.facebook", "Facebook", { ph: "page name or full link" }), fText("contact.tiktok", "TikTok", { ph: "@handle or full link" })]],
    ] },
    { id: "hero", label: "Top banner", lead: "The first thing visitors see.", cards: () => [
      ["Text", [fText("hero.title", "Headline (first line)", { full: true }), fText("hero.titleAccent", "Headline (italic line)", { full: true }), fText("hero.subtitle", "Intro paragraph", { area: true }),
        fText("hero.primaryCta", "WhatsApp button text"), fText("hero.secondaryCta", "Second button text"), fText("hero.note", "Small note under buttons", { full: true })]],
      ["Arch photos", [0, 1, 2].map((i) => imageControl(() => (get("hero.images") || [])[i], (v) => { const a = get("hero.images") || []; a[i] = v; set("hero.images", a); }, ["Left arch", "Centre arch (largest)", "Right arch"][i]))],
    ] },
    { id: "gallery", label: "Gallery", lead: "Upload, caption, categorise and reorder your photos. Categories become filter buttons.", cards: () => [
      ["Section", [...sec("gallery"), fText("gallery.subtitle", "Intro text", { area: true, rows: 2 })]],
      ["Photos", [fGallery()]],
    ] },
    { id: "services", label: "Services", lead: "What you offer. Each one gets an 'Ask about this' WhatsApp link.", cards: () => [
      ["Section", [...sec("services"), fText("services.subtitle", "Intro text", { area: true, rows: 2 })]],
      ["Services", [fList("services.items", { itemName: "Service", labelKey: "title", blank: { title: "New service", text: "", image: "" }, fields: [["title", "text", "Name", { full: true }], ["text", "area", "Description"], ["image", "image", "Photo"]] })]],
    ] },
    { id: "steps", label: "How it works", lead: "Steps for booking with you.", cards: () => [
      ["Section", sec("steps")],
      ["Steps", [fList("steps.items", { itemName: "Step", labelKey: "title", blank: { title: "New step", text: "" }, fields: [["title", "text", "Title", { full: true }], ["text", "area", "Text"]] })]],
    ] },
    { id: "packages", label: "Packages & prices", lead: "Optional. Turn on when you're ready to show starting prices.", cards: () => [
      ["Section", [...sec("packages"), fText("packages.subtitle", "Intro text", { area: true, rows: 2 })]],
      ["Packages", [fList("packages.items", { itemName: "Package", labelKey: "name", blank: { name: "New package", price: "From $", features: "", highlight: false }, fields: [["name", "text", "Name"], ["price", "text", "Price"], ["features", "area", "What's included (one per line)"], ["highlight", "toggle", "Highlight this package"]] })]],
    ] },
    { id: "testimonials", label: "Reviews", lead: "Real reviews from your customers. The section stays hidden until you add one.", cards: () => [
      ["Section", sec("testimonials")],
      ["Reviews", [fList("testimonials.items", { itemName: "Review", labelKey: "name", blank: { quote: "", name: "", event: "" }, fields: [["quote", "area", "Review"], ["name", "text", "Customer name"], ["event", "text", "Event (optional)"]] })]],
    ] },
    { id: "faq", label: "FAQ", lead: "Common questions.", cards: () => [
      ["Section", sec("faq")],
      ["Questions", [fList("faq.items", { itemName: "Question", labelKey: "q", blank: { q: "New question?", a: "" }, fields: [["q", "text", "Question", { full: true }], ["a", "area", "Answer"]] })]],
    ] },
    { id: "contact", label: "Contact & planner", lead: "The contact section and the 'Plan your setup' WhatsApp form.", cards: () => [
      ["Contact section", [fText("contactSection.title", "Heading"), fText("contactSection.titleAccent", "Heading (italic part)"), fText("contactSection.subtitle", "Text", { area: true, rows: 2 })]],
      ["Planner form", [fToggle("planner.show", "Show the planner form"), fText("planner.title", "Heading"), fText("planner.titleAccent", "Heading (italic part)"), fText("planner.subtitle", "Text", { area: true, rows: 2 }),
        fStrings("planner.occasions", "Occasion options")]],
      ["Size options", [fList("planner.sizes", { itemName: "Size", labelKey: "name", blank: { name: "New size", text: "" }, fields: [["name", "text", "Name"], ["text", "text", "Description"]] })]],
      ["Colour options", [fList("planner.colours", { itemName: "Colour", labelKey: "name", blank: { name: "New colour", hex: "#f2b8c6" }, fields: [["name", "text", "Name"], ["hex", "color", "Colour"]] })]],
      ["Footer", [fText("footer.text", "Footer text", { full: true })]],
    ] },
    { id: "look", label: "Colours & SEO", lead: "Brand colours and how the site appears on Google and when shared.", cards: () => [
      ["Brand colours", [fColor("theme.plum", "Main (headings, buttons)"), fColor("theme.rose", "Accent (italic words)"), fColor("theme.blush", "Soft background"), fColor("theme.paper", "Page background")]],
      ["Search & sharing", [fText("seo.title", "Page title", { full: true }), fText("seo.description", "Description", { area: true, rows: 2 }), fImage("seo.ogImage", "Share image", "Shown when your link is shared on WhatsApp, Facebook etc.")]],
    ] },
  ];

  function drawTabs() {
    $("#tabs").replaceChildren(...TABS.map((t) => h("button", { class: "tab" + (t.id === tab ? " on" : ""), onclick: () => { tab = t.id; drawTabs(); drawPanel(); scrollTo({ top: 0 }); } }, t.label)));
  }
  function drawPanel() {
    if(tab==="orders") return drawOrders();
    const t = TABS.find((x) => x.id === tab);
    $("#panel").replaceChildren(h("h2", {}, t.label), h("p", { class: "lead" }, t.lead),
      ...t.cards().map(([title, fields]) => h("section", { class: "card" }, h("h3", {}, title), h("div", { class: "fgrid" }, fields))));
  }

  // ---------- app flow ----------
  function showLogin(msg) {
    token = ""; localStorage.removeItem(TOKEN_KEY);
    $("#app").hidden = true; $("#login").hidden = false;
    $("#login-err").textContent = msg || "";
    $("#login-form").password.focus();
  }
  async function boot() {
    if (!token) return showLogin();
    try {
      const r = await api("/api/content");
      if (!r.content) return showLogin();
      content = r.content; storage = r.storage;
    } catch (e) { if (e.message !== "auth") showLogin(e.message); return; }
    $("#login").hidden = true; $("#app").hidden = false;
    const w = $("#warn");
    if (storage === "none") { w.hidden = false; w.textContent = "Saving isn't set up yet: add GITHUB_TOKEN and GITHUB_REPO in your Vercel project settings (see README), then redeploy."; }
    drawTabs(); drawPanel();
  }
  $("#login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector("button"); btn.disabled = true;
    try {
      const r = await api("/api/login", { method: "POST", body: JSON.stringify({ password: e.target.password.value }) });
      token = r.token; localStorage.setItem(TOKEN_KEY, token); e.target.reset(); boot();
    } catch (err) { $("#login-err").textContent = err.message; }
    btn.disabled = false;
  });
  $("#save").addEventListener("click", async () => {
    const b = $("#save"); b.disabled = true; b.textContent = "Saving…";
    try {
      await api("/api/content", { method: "PUT", body: JSON.stringify({ content }) });
      dirty = false; $("#status").textContent = "All changes saved";
      toast(storage === "github" ? "Saved! Your site updates within a minute." : "Saved!");
    } catch (e) { if (e.message !== "auth") { toast(e.message, true); b.disabled = false; } }
    b.textContent = "Save changes";
  });
  $("#logout").addEventListener("click", () => { if (dirty && !confirm("You have unsaved changes. Log out anyway?")) return; dirty = false; showLogin(); });
  addEventListener("keydown", (e) => { if ((e.metaKey || e.ctrlKey) && e.key === "s") { e.preventDefault(); if (!$("#save").disabled) $("#save").click(); } });
  boot();
})();
