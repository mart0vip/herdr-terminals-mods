// Lista todos los mods de mods/ según su uso real:
//   Ventanas  → mod.json con "overlay": clic = mod.open
//   Paneles   → files/changes/pipeline-status: clic = pane.split (a la derecha)
//   Piezas de layout / Internos → en gris, sin clic (necesitan un layout o props)
import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { appHome, checking, readTextFile, run, theme, watchFolder } from "herdr";
import * as fs from "fs/promises";

// Diálogos, menús y cabeceras que Herdr abre con props: no sirven sueltos.
const INTERNAL = new Set(["confirm", "prompt", "menu", "peek", "toast", "company-toast", "worktree",
  "new-menu", "pane", "company-pane", "sheet-pane", "terminals-pane"]);
const PANELS = new Set(["files", "changes", "pipeline-status"]);
const ACTIONS = { help: ["app.help", {}] };

const SECTIONS = [
  ["window", "Ventanas"],
  ["panel", "Paneles"],
  ["piece", "Piezas de layout"],
  ["internal", "Internos"],
];

async function exists(path) {
  try { await readTextFile(path); return true; } catch { return false; }
}

async function scan() {
  const home = appHome();
  const names = (await fs.readdir(`${home}/mods`))
    .map((e) => (typeof e === "string" ? e : e.name))
    .filter((n) => !n.startsWith(".")).sort();
  const used = new Set();
  for (const f of await fs.readdir(`${home}/layouts`)) {
    if (!f.endsWith(".json")) continue;
    try {
      for (const m of (await readTextFile(`${home}/layouts/${f}`)).matchAll(/"mod"\s*:\s*"([^"]+)"/g)) used.add(m[1]);
    } catch {}
  }
  const mods = [];
  for (const name of names) {
    let cfg = null;
    try { cfg = JSON.parse(await readTextFile(`${home}/mods/${name}/mod.json`)); } catch {}
    if (!cfg && !(await exists(`${home}/mods/${name}/main.js`))) continue;
    let kind;
    if (INTERNAL.has(name)) kind = "internal";
    else if (ACTIONS[name]) kind = "window";
    else if (cfg?.overlay) kind = "window";
    else if (PANELS.has(name)) kind = "panel";
    else if (used.has(name) || cfg?.place === "none") kind = "piece";
    else kind = "panel";
    mods.push({ name, title: cfg?.title ?? "", kind });
  }
  return mods;
}

export default class ModList extends View {
  init(_props, cx) {
    this.mods = [];
    this.error = "";
    this.loaded = false;
    this.gen = 0;
    if (checking()) return;
    this.start(cx);
  }

  // Recarga al cambiar mods/ o layouts/ (sin sondeo). Retry reinicia el ciclo.
  start(cx) {
    const gen = ++this.gen;
    cx.spawn(async (cx) => {
      const home = appHome();
      while (gen === this.gen) {
        try {
          const mods = await scan();
          const same = JSON.stringify(mods) === JSON.stringify(this.mods);
          if (!same || this.error || !this.loaded) { this.mods = mods; this.error = ""; this.loaded = true; cx.notify(); }
          const a = watchFolder(`${home}/mods`);
          const b = watchFolder(`${home}/layouts`);
          await Promise.race([a, b]);
          a.cancel(); b.cancel();
        } catch (e) {
          this.error = String(e);
          this.loaded = true;
          cx.notify();
          return;
        }
      }
    });
  }

  open(m) {
    if (ACTIONS[m.name]) run(...ACTIONS[m.name]);
    else if (m.kind === "window") run("mod.open", { name: m.name });
    else if (m.kind === "panel") run("pane.split", { direction: "right", mod: m.name });
  }

  render() {
    const t = theme();
    const row = (m) => {
      const live = m.kind === "window" || m.kind === "panel";
      return h_flex().id(`mod-${m.name}`).w_full().flex_none().h(30).px(8).gap(8).items_center().rounded(8)
        .when(live, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover)).on_click(() => this.open(m)))
        .child(div().flex_none().text_color(live ? t.foreground : t.dim).child(m.name))
        .child(div().flex_1().min_w(0).truncate().text_size(11).text_color(t.dim).child(m.title));
    };
    const note = (text) => div().px(8).py(6).text_size(12).text_color(t.muted).child(text);
    const body = [];
    if (this.error) {
      body.push(note(`No se pudo leer mods/: ${this.error}`));
      body.push(h_flex().id("mod-retry").flex_none().h(30).px(8).items_center().rounded(8).cursor_pointer()
        .hover((s) => s.bg(t.hover)).text_color(t.accent)
        .on_click((_e, cx) => { this.error = ""; cx.notify(); this.start(cx); }).child("Reintentar"));
    } else if (!this.loaded) {
      body.push(note("Cargando…"));
    } else if (this.mods.length === 0) {
      body.push(note("No hay mods en mods/"));
    } else {
      for (const [kind, label] of SECTIONS) {
        const list = this.mods.filter((m) => m.kind === kind);
        if (list.length === 0) continue;
        body.push(div().flex_none().px(8).pt(8).pb(2).text_size(11).text_color(t.muted).child(`${label} (${list.length})`));
        body.push(...list.map(row));
      }
    }
    // Cabecera y márgenes iguales a los de Spaces y Agents.
    return v_flex().size_full().min_h(0).bg(t.chrome).text_size(13)
      .child(h_flex().h(31).flex_none().pl(16).pr(10).items_center().justify_between().text_size(11.5).text_color(t.dim)
        .child(div().font_medium().child("Mods"))
        .child(div().child(String(this.mods.length))))
      .child(v_flex().id("mod-list-scroll").flex_1().min_h(0).px(8).pb(14).overflow_y_scrollbar().children(body));
  }
}
