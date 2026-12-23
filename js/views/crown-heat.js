/* Crown width and heat, by 1 km square (RQ2: where should new trees go?)                         Andras

   To build
     Chart      Scatter plot with one dot per 1 km square.
                  x  average crown width of its street trees in metres, about 2 to 9
                  y  hot days per year, average of 2018 to 2022, about 14 to 38
                Dashed lines at Vienna's medians split it into hot or cool, and narrow or wide.
                Leave out squares with fewer than 30 street trees (square.enough is false).
     Switch     District (at the start): the squares of the selected district.
                Vienna: all squares, with the district's squares standing out.
     Drag       Dragging over dots picks their squares: state.set({ squares: new Set(ids) }).
                Fill the picked dots. The map outlines the same squares.
     Hover      Tooltip with the hot days, the average crown width and the number of street trees.
     Reset      Back to District, and state.squares is empty again.

   Data         data.squaresIn(state.years)    { id, hotDays, crownWidth, trees, enough, districts }
                data.mediansIn(state.years)    { hotDays, crownWidth }
                A square belongs to a district if square.districts.has(state.district).
   Changes      Redraw when changed has "district", "years", "squares" or "reset". */

import { colors, one } from "../style.js";

export function create(container, { data, state, tooltip }) {
  // Draw here what never changes: the svg, the axis titles, the switch. Start with
  //   const { width, height } = container.getBoundingClientRect();
  //   const svg = d3.select(container).append("svg").attr("width", width).attr("height", height);
  const box = d3.select(container).append("div").attr("class", "to-build");      // replace these three lines
  box.append("p").text("To build: scatter plot of the 1 km squares");
  const summary = box.append("p").attr("class", "summary");

  // The page calls this function at the start and after every change. Draw here what depends on the selection.
  return function update(changed) {
    const medians = data.mediansIn(state.years);
    const squares = data.squaresIn(state.years).filter(s => s.enough && s.districts.has(state.district));
    const hotAndNarrow = squares.filter(s => s.hotDays > medians.hotDays && s.crownWidth < medians.crownWidth);
    summary.text(`${data.district(state.district).label}: ${hotAndNarrow.length} of ${squares.length} squares are hotter than `
      + `Vienna's median (${one(medians.hotDays)} days) and have narrower crowns (under ${one(medians.crownWidth)} m).`);
  };
}
