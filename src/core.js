/* ===== ОБЩИЕ ФУНКЦИИ (одинаковые во всех интерактивах) ===== */
"use strict";

const LETTERS = ["А", "Б", "В", "Г", "Д", "Е"];

/** Создать элемент: h("div", {class: "x", onclick: fn}, "текст", другойЭлемент) */
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "html") el.innerHTML = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Сообщение для экранного диктора */
function announce(text) {
  let live = document.getElementById("live");
  if (!live) { live = h("div", { id: "live", class: "sr-only", "aria-live": "polite" }); document.body.append(live); }
  live.textContent = "";
  setTimeout(() => { live.textContent = text; }, 30);
}

/** Окно подтверждения. Возвращает Promise<boolean> */
function confirmDialog(title, text, okText = "Да", cancelText = "Отмена") {
  return new Promise((resolve) => {
    const dlg = h("dialog", { "aria-labelledby": "dlg-t" },
      h("h3", { id: "dlg-t" }, title),
      text ? h("p", {}, text) : null,
      h("div", { class: "actions" },
        h("button", { class: "btn ghost", type: "button", onclick: () => close(false) }, cancelText),
        h("button", { class: "btn", type: "button", onclick: () => close(true) }, okText)
      )
    );
    function close(v) { dlg.close(); dlg.remove(); resolve(v); }
    dlg.addEventListener("cancel", (e) => { e.preventDefault(); close(false); });
    document.body.append(dlg);
    dlg.showModal();
    dlg.querySelector(".btn.ghost").focus();
  });
}

/** Показать картинку крупно */
function lightbox(src, alt, caption) {
  const dlg = h("dialog", { class: "lightbox", "aria-label": alt || "Изображение" },
    h("img", { src, alt: alt || "" }),
    h("div", { class: "actions" },
      h("p", { class: "caption" }, caption || ""),
      h("button", { class: "btn", type: "button", onclick: () => { dlg.close(); dlg.remove(); } }, "Закрыть")
    )
  );
  dlg.addEventListener("click", (e) => { if (e.target === dlg) { dlg.close(); dlg.remove(); } });
  dlg.addEventListener("close", () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
}

/** Иллюстрация с кнопкой «Увеличить» (zoom = true) */
function figure(src, alt, caption, zoom) {
  return h("figure", { class: "visual", style: "margin:0" },
    h("img", { src, alt: alt || "" }),
    caption ? h("figcaption", { class: "caption" }, caption) : null,
    zoom ? h("button", { class: "icon-btn zoom-btn", type: "button", onclick: () => lightbox(src, alt, caption) }, "🔍 Увеличить") : null
  );
}

/**
 * Вопрос с вариантами ответа и одним верным.
 * item: { situation?, question, options: [...], correct: индекс, hints?: [...], hint?, explain }
 * opts: { onSolved(feedbackEl, block) — вызывается после верного ответа, okTitle? }
 * Неверный вариант помечается ✗ и блокируется, можно выбрать ещё раз.
 */
function questionBlock(item, opts = {}) {
  const fb = h("div", { class: "feedback", "aria-live": "polite" });
  const list = h("ul", { class: "options" });
  const block = h("div", { class: "qblock" },
    item.situation ? h("p", { class: "situation", html: item.situation }) : null,
    h("h3", { class: "question" }, item.question),
    list, fb
  );
  const buttons = item.options.map((text, i) => {
    const b = h("button", { class: "opt", type: "button", onclick: () => pick(i) },
      h("span", { class: "letter", "aria-hidden": "true" }, LETTERS[i]),
      h("span", { class: "txt" }, h("span", { class: "sr-only" }, LETTERS[i] + ". "), text),
      h("span", { class: "mark" })
    );
    list.append(h("li", {}, b));
    return b;
  });
  function pick(i) {
    const b = buttons[i];
    if (i === item.correct) {
      buttons.forEach((x, j) => { x.disabled = true; if (j !== i && !x.classList.contains("is-wrong")) x.classList.add("is-dim"); });
      b.classList.add("is-correct");
      b.querySelector(".mark").textContent = "✓ Верно";
      fb.className = "feedback ok";
      fb.replaceChildren(
        h("div", { class: "fb-title" }, "✓ ", opts.okTitle || "Верно!"),
        item.explain ? h("p", { html: item.explain }) : null
      );
      announce("Верно! " + (item.explain || "").replace(/<[^>]+>/g, ""));
      if (opts.onSolved) opts.onSolved(fb, block);
    } else {
      b.disabled = true;
      b.classList.add("is-wrong");
      b.querySelector(".mark").textContent = "✗ Не то";
      const hint = (item.hints && item.hints[i]) || item.hint || "Подумай ещё и выбери другой вариант.";
      fb.className = "feedback bad";
      fb.replaceChildren(
        h("div", { class: "fb-title" }, "✗ ", opts.badTitle || "Не совсем так"),
        h("p", { html: hint })
      );
      announce("Не совсем так. " + hint.replace(/<[^>]+>/g, ""));
      const next = buttons.find((x) => !x.disabled);
      if (next) next.focus();
    }
  }
  return block;
}

/** Кнопка «Начать заново» в шапке (с подтверждением) */
function restartButton(onRestart, label = "Начать заново") {
  return h("button", {
    class: "icon-btn", type: "button",
    onclick: async () => {
      if (await confirmDialog("Начать заново?", "Все ответы будут сброшены.", "Да, начать заново", "Отмена")) onRestart();
    }
  },
    h("span", { html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v5h5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>' }),
    h("span", { class: "lbl" }, label)
  );
}

/** Показать экран: заменяет содержимое main и переводит фокус на заголовок */
function show(screenEl) {
  const main = document.getElementById("main");
  main.replaceChildren(screenEl);
  window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
  const head = screenEl.querySelector("h2, h3");
  if (head) { head.setAttribute("tabindex", "-1"); head.focus({ preventScroll: true }); }
}
