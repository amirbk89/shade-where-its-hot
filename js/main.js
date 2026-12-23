/* Starts the page: loads the data, fills the bar at the top and puts each view into its panel. */

import { loadData } from "./data.js";
import { createState } from "./state.js";
import { createTooltip } from "./tooltip.js";

// One panel and one file in js/views/ per view.
const names = ["map", "crown-heat", "district-comparison", "tree-diversity", "planting"];

const data = await loadData();
const state = createState(5);                     // the page opens with 5 Margareten
const tooltip = createTooltip();
document.querySelector("#loading").remove();

// ---------------------------------------------------------------- the views
// An error in one view, even a typing mistake in its file, shows up in its own panel. The other views keep working.
const views = await Promise.all(names.map(async id => {
  try {
    return [id, await import(`./views/${id}.js`)];
  } catch (error) {
    return [id, { create() { throw error; } }];
  }
}));
let updates = [];

function attempt(id, run) {
  try {
    return run();
  } catch (error) {
    console.error(`Error in the view "${id}":`, error);
    const box = document.querySelector(`#${id} .view`);
    box.replaceChildren(Object.assign(document.createElement("p"), { className: "error", textContent: `Error in this view: ${error.message}` }));
  }
}

const update = changed => updates.forEach(([id, run]) => attempt(id, () => run(changed)));

// Draws every view at the current size of its panel.
function drawAll() {
  tooltip.hide();
  updates = views.map(([id, view]) => {
    const container = document.querySelector(`#${id} .view`);
    container.replaceChildren();
    return [id, attempt(id, () => view.create(container, { data, state, tooltip })) ?? (() => {})];
  });
  update(new Set(["district", "hover", "years", "squares", "kind"]));
}

// ---------------------------------------------------------------- the bar at the top
const menu = d3.select("#district");
menu.selectAll("option").data(data.districts).join("option").attr("value", d => d.id).text(d => d.label);
menu.on("change", () => state.set({ district: +menu.property("value") }));

const FIRST = 1950, LAST = d3.max(data.trees, t => t.year);         // the left end stands for 1950 and earlier
const from = d3.select("#years-from"), to = d3.select("#years-to");
for (const slider of [from, to]) slider.attr("min", FIRST).attr("max", LAST).on("input", chooseYears);

function chooseYears() {
  const years = [+from.property("value"), +to.property("value")].sort(d3.ascending);
  const all = years[0] === FIRST && years[1] === LAST;
  state.set({ years: all ? null : [years[0] === FIRST ? 0 : years[0], years[1]] });
}

function showBar() {
  menu.property("value", state.district);
  const [first, last] = state.years ?? [0, LAST];
  if (!state.years) { from.property("value", FIRST); to.property("value", LAST); }
  d3.select("#years-text").text(!state.years ? "all" : first === 0 ? `up to ${last}` : first === last ? first : `${first} to ${last}`);
  const place = year => `${(Math.max(year, FIRST) - FIRST) / (LAST - FIRST) * 100}%`;
  d3.select(".range").style("--from", place(first)).style("--to", place(last));
}

d3.select("#reset").on("click", () => state.reset());

// ---------------------------------------------------------------- start
state.on(changed => { showBar(); update(changed); });
showBar();
drawAll();

let waiting;
window.addEventListener("resize", () => { clearTimeout(waiting); waiting = setTimeout(drawAll, 150); });

window.page = { data, state };                    // to try things out in the browser's console: page.state.set({ district: 10 })
