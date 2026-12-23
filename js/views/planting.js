/* Planting and population (RQ3: has planting kept up with new residents?)                     Alexander

   To build
     Line chart   x  year, 2011 to 2024
                  y  street trees, starting at 0
                  A solid blue line for the trees planted, a dashed grey line for the trees needed at Vienna's rate,
                  and the area between them in light grey. The gap in the last year is written at the end of the lines.
     Bar strip    23 vertical bars, sorted by gap from furthest ahead to furthest behind, with district numbers.
                  The zero line is Vienna's pace. The nine hottest districts are orange (d.isHot), the others grey,
                  and the selected district has a thick black outline.
     Click        A bar selects its district: state.set({ district: d.id }).
     Hover        On the line chart, a vertical line at the nearest year and a tooltip with planted, needed and gap.
                  On the bars, a tooltip with the residents added, the trees planted and the gap.
     Summary      The line between the two charts, already written in update().

   Data           data.plantingIn(state.years)   { from, to, rate, districts }
                  Each district has { id, label, isHot, added, planted, needed, gap, rank, per1000, byYear },
                  and byYear is a list of { year, planted, needed, gap }, added up since the first year.
                  It is null if the chosen years cover fewer than two of the years from 2011 to 2024.
   Changes        Redraw when changed has "district" or "years". */

import { colors, whole, about } from "../style.js";

export function create(container, { data, state, tooltip }) {
  // Draw here what never changes: the svg, the axis titles. Start with
  //   const { width, height } = container.getBoundingClientRect();
  //   const svg = d3.select(container).append("svg").attr("width", width).attr("height", height);
  const box = d3.select(container).append("div").attr("class", "to-build");      // replace these three lines
  box.append("p").text("To build: line chart of planted and needed trees, and a bar per district");
  const summary = box.append("p").attr("class", "summary");

  // The page calls this function at the start and after every change. Draw here what depends on the selection.
  return function update(changed) {
    const planting = data.plantingIn(state.years);
    if (!planting) {
      summary.text("Please choose at least two planting years between 2011 and 2024, the years with population figures.");
      return;
    }
    const d = planting.districts.find(row => row.id === state.district);
    summary.text(`${d.label}, ${planting.from} to ${planting.to}: ${d.added > 0 ? "+" : ""}${whole(d.added)} residents, `
      + `${whole(d.planted)} street trees planted. About ${about(Math.abs(d.gap))} trees ${d.gap < 0 ? "behind" : "ahead of"} `
      + `Vienna's pace of ${whole(planting.rate)} per 1,000 new residents, rank ${d.rank} of 23.`);
  };
}
