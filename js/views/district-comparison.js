/* District comparison (RQ4: do hot districts have fewer street trees?)                         Muhammed

   To build
     Chart      Scatter plot with 23 dots of equal size, one per district.
                  x  hot days per year, average of 2013 to 2022, 21.5 to 34.1
                  y  street trees per 1,000 residents (23 to 184) or per km² (141 to 1,041), starting at 0
                The nine hottest districts are orange (d.isHot), the others grey, with small district numbers.
                The selected district has a black ring and its name.
                A dashed line with its value marks Vienna as a whole: 58 or 280.
     Switch     "Per 1,000 residents" (at the start) or "Per km²". The dots move to their new heights in
                0.75 seconds, and the y-axis and the Vienna line change with them.
     Click      A dot selects its district: state.set({ district: d.id }).
     Hover      Tooltip with hot days (2013 to 2022, and 1961 to 1990), street trees, residents, area, and both
                rates with their ranks. state.set({ hover: d.id }) outlines the district on the map, and
                state.hover tells you when the mouse is over a district there: mark its dot, too.
     Summary    The line below the chart, already written in update().
     Reset      Back to "Per 1,000 residents".

   Data         data.districts   { id, name, label, residents, area, hotDays, hotDaysBefore, isHot, trees,
                                   treesPer1000, treesPerKm2, rankPer1000, rankPerKm2, missing }
                data.vienna      { treesPer1000, treesPerKm2 }
   Changes      Redraw when changed has "district", "hover" or "reset". The planting years don't change this view,
                because it always counts every street tree. Say so in a note under the chart. */

import { colors, whole, one, about } from "../style.js";

export function create(container, { data, state, tooltip }) {
  // Draw here what never changes: the svg, the axis titles, the switch. Start with
  //   const { width, height } = container.getBoundingClientRect();
  //   const svg = d3.select(container).append("svg").attr("width", width).attr("height", height);
  const box = d3.select(container).append("div").attr("class", "to-build");      // replace these three lines
  box.append("p").text("To build: scatter plot of the 23 districts");
  const summary = box.append("p").attr("class", "summary");

  // The page calls this function at the start and after every change. Draw here what depends on the selection.
  return function update(changed) {
    const d = data.district(state.district);
    summary.text(`${d.label}: rank ${d.rankPer1000} of 23 per resident, rank ${d.rankPerKm2} of 23 per km². `
      + `About ${about(Math.abs(d.missing))} street trees ${d.missing > 0 ? "short of" : "above"} `
      + `Vienna's ${whole(data.vienna.treesPer1000)} per 1,000 residents.`);
  };
}
