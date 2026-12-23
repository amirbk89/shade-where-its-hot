/* Tree diversity (RQ1: do districts rely on a few kinds of tree?)                                  Amir

   To build
     Chart      Horizontal bars for the eight most common kinds in the selected district, longest at the top.
                  Length  share of the district's street trees
                A dashed line marks the limit: 10% for a species, 20% for a genus, 30% for a family.
                Bars over the limit are blue (d.isOver), the others grey.
                A black tick on each bar shows the kind's share in all of Vienna.
     Switch     Species (at the start), Genus or Family. The limit line moves with it.
     Click      A bar colours the map by its kind: state.set({ kind: { level, name: d.name } }).
                The map does the rest. Mark the bar of state.kind.
     Hover      Tooltip with the number of trees, the share here and the share in Vienna.
     Summary    The line below the chart, already written in update().
     Reset      Back to Species, and state.kind is null again.

   Data         data.kindsIn(state.years, state.district, level)   { name, german, trees, share, shareVienna, isOver }
                LIMITS[level]
   Changes      Redraw when changed has "district", "years", "kind" or "reset". */

import { colors, percent } from "../style.js";
import { LIMITS } from "../data.js";

export function create(container, { data, state, tooltip }) {
  // Draw here what never changes: the svg, the axis titles, the switch. Start with
  //   const { width, height } = container.getBoundingClientRect();
  //   const svg = d3.select(container).append("svg").attr("width", width).attr("height", height);
  const box = d3.select(container).append("div").attr("class", "to-build");      // replace these three lines
  box.append("p").text("To build: bars for the eight most common kinds of tree");
  const summary = box.append("p").attr("class", "summary");

  // The page calls this function at the start and after every change. Draw here what depends on the selection.
  return function update(changed) {
    const over = level => data.kindsIn(state.years, state.district, level).filter(d => d.isOver);
    const species = over("species");
    const names = species.map(d => `${d.name} ${percent(d.share)}`).join(", ");
    summary.text(`${data.district(state.district).label}: ${species.length} species over the 10% limit${names && ` (${names})`}. `
      + `Genus limit: ${over("genus").length ? "broken" : "kept"}. Family limit: ${over("family").length ? "broken" : "kept"}.`);
  };
}
