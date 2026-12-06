/* ===== ЛОГИКА «Диагностика командных качеств» =====
   Карточку можно перетащить в колонку или нажать на карточку, а затем на колонку.
   На узком экране у выбранной карточки появляются кнопки качеств. */
"use strict";

let order = [];     // порядок карточек (перемешивается один раз при старте)
let placed = [];    // placed[i] = номер колонки или -1
let selected = -1;
let lastMsg = null;

function header() {
  const n = placed.filter((g) => g >= 0).length;
  document.getElementById("progress").textContent = `Разложено: ${n} из ${DATA.cards.length}`;
}

function place(ci, g) {
  const c = DATA.cards[ci];
  if (c.group === g) {
    placed[ci] = g;
    lastMsg = { ok: true, ci, text: `«${DATA.groups[g].name}» — подходит. ${c.why}` };
    announce("Подходит. " + c.why);
  } else {
    lastMsg = { ok: false, ci, text: `«${DATA.groups[g].name}» — ${DATA.wrong}` };
    announce(DATA.wrong);
  }
  selected = -1;
  if (placed.every((x) => x >= 0)) return render(true);
  render();
}

function cardEl(ci, inColumn) {
  const c = DATA.cards[ci];
  if (inColumn) {
    return h("li", { class: "card placed" + (lastMsg && lastMsg.ok && lastMsg.ci === ci ? " fresh" : "") },
      h("span", { class: "ok-mark", "aria-hidden": "true" }, "✓"), h("span", {}, c.text),
      h("span", { class: "why" }, c.why));
  }
  const isSel = selected === ci;
  const el = h("li", { class: "card" + (isSel ? " sel" : "") + (lastMsg && !lastMsg.ok && lastMsg.ci === ci ? " shake" : "") },
    h("button", { class: "card-btn", type: "button", "aria-pressed": String(isSel),
      onclick: () => { selected = isSel ? -1 : ci; lastMsg = null; render(); } }, c.text),
    isSel ? h("div", { class: "quick", role: "group", "aria-label": "Выберите качество" },
      DATA.groups.map((g, gi) => h("button", { class: "q-btn", type: "button", onclick: () => place(ci, gi) }, g.name))) : null
  );
  // перетаскивание (мышь, палец, перо)
  el.querySelector(".card-btn").addEventListener("pointerdown", (e) => startDrag(e, ci, el));
  return el;
}

/* ---------- перетаскивание ---------- */
function startDrag(e, ci, el) {
  if (e.button !== 0) return;
  const sx = e.clientX, sy = e.clientY;
  let ghost = null;
  const move = (ev) => {
    if (!ghost && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 8) return;
    if (!ghost) {
      const r = el.getBoundingClientRect();
      ghost = el.cloneNode(true);
      ghost.classList.add("ghost");
      ghost.style.width = r.width + "px";
      document.body.append(ghost);
      el.classList.add("dragging");
    }
    ghost.style.left = ev.clientX + "px";
    ghost.style.top = ev.clientY + "px";
    document.querySelectorAll(".col").forEach((c) => c.classList.toggle("over", hit(c, ev)));
  };
  const up = (ev) => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    if (!ghost) return;
    ghost.remove();
    el.classList.remove("dragging");
    const col = [...document.querySelectorAll(".col")].find((c) => hit(c, ev));
    document.querySelectorAll(".col").forEach((c) => c.classList.remove("over"));
    if (col) place(ci, +col.dataset.g); else render();
    // клик после перетаскивания не нужен
    window.addEventListener("click", (k) => { k.stopPropagation(); k.preventDefault(); }, { capture: true, once: true });
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
}
const hit = (el, ev) => { const r = el.getBoundingClientRect(); return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom; };

/* ---------- экраны ---------- */
function startScreen() {
  order = shuffle(DATA.cards.map((_, i) => i));
  placed = DATA.cards.map(() => -1);
  selected = -1;
  lastMsg = null;
  document.getElementById("progress").textContent = "";
  show(h("section", { class: "screen" },
    h("div", { class: "hero" },
      h("img", { class: "hero-pic", src: DATA.start.img, alt: "" }),
      h("h2", {}, DATA.start.heading),
      h("p", { class: "lead" }, DATA.start.text),
      h("ul", { class: "legend" }, DATA.groups.map((g) =>
        h("li", {}, h("img", { src: g.img, alt: "" }), h("b", {}, g.name), h("span", {}, g.desc)))),
      h("p", { class: "note" }, DATA.start.note),
      h("div", { class: "actions" }, h("button", { class: "btn big", type: "button", onclick: () => render() }, DATA.start.button + " →"))
    )
  ));
}

function render(finished) {
  header();
  const pool = order.filter((ci) => placed[ci] < 0);
  const msg = lastMsg ? h("div", { class: "feedback " + (lastMsg.ok ? "ok" : "bad") },
    h("div", { class: "fb-title" }, lastMsg.ok ? "✓ Подходит" : "✗ Не совсем"), h("p", {}, lastMsg.text)) : null;
  const cols = h("div", { class: "cols" }, DATA.groups.map((g, gi) =>
    h("section", { class: "col" + (selected >= 0 ? " target" : ""), "data-g": gi, "aria-label": g.name },
      h("button", { class: "col-head", type: "button", disabled: selected < 0, onclick: () => place(selected, gi),
        "aria-label": selected >= 0 ? `Положить выбранную карточку в колонку «${g.name}»` : g.name },
        h("img", { src: g.img, alt: "" }),
        h("span", {}, h("b", {}, g.name), h("small", {}, g.desc)),
        selected >= 0 ? h("span", { class: "drop-hint" }, "Положить сюда ↓") : null),
      h("ul", { class: "col-cards" }, order.filter((ci) => placed[ci] === gi).map((ci) => cardEl(ci, true)))
    )));
  const scr = h("section", { class: "screen" },
    finished ? h("div", { class: "hero fin" },
      h("img", { class: "hero-pic", src: DATA.final.img, alt: "" }),
      h("h2", {}, DATA.final.heading),
      h("p", { class: "final-msg" }, "«" + DATA.final.text + "»"),
      h("p", { class: "class-q" }, h("b", {}, "Вопрос: "), DATA.final.question),
      h("div", { class: "actions" }, restartButton(startScreen, "Начать заново"))) :
    h("div", { class: "pool-wrap" },
      h("h2", { class: "pool-h" }, "Карточки"),
      h("p", { class: "how" }, "Перетащите карточку в колонку — или нажмите на карточку, а затем на название качества."),
      msg,
      h("ul", { class: "pool" }, pool.map((ci) => cardEl(ci, false)))),
    cols
  );
  const main = document.getElementById("main");
  main.replaceChildren(scr);
  if (finished) { const hd = scr.querySelector("h2"); hd.setAttribute("tabindex", "-1"); hd.focus(); window.scrollTo(0, 0); }
  else if (selected >= 0) { const b = scr.querySelector(".card.sel .card-btn"); if (b) b.focus({ preventScroll: true }); }
  else { const b = scr.querySelector(".pool .card-btn"); if (b && lastMsg) b.focus({ preventScroll: true }); }
}

document.getElementById("title").firstChild.textContent = DATA.title;
document.getElementById("subtitle").textContent = DATA.subtitle;
document.getElementById("restart").append(restartButton(startScreen));
startScreen();
