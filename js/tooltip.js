/* One tooltip for all views.

     .on("pointermove", (event, d) => tooltip.show(event, "5 Margareten", [["Hot days a year", "32.1"]]))
     .on("pointerleave", () => tooltip.hide()) */

export function createTooltip() {
  const box = d3.select("body").append("div").attr("class", "tooltip").attr("hidden", true);

  function show(event, title, lines = []) {
    box.attr("hidden", null).html("");
    box.append("strong").text(title);
    const rows = box.append("table").selectAll("tr").data(lines).join("tr");
    rows.append("td").text(d => d[0]);
    rows.append("td").text(d => d[1]);

    // Beside the mouse, but always inside the window.
    const { width, height } = box.node().getBoundingClientRect();
    const left = event.clientX + 16 + width > window.innerWidth ? event.clientX - width - 16 : event.clientX + 16;
    const top = Math.min(event.clientY + 12, window.innerHeight - height - 8);
    box.style("left", `${Math.max(8, left)}px`).style("top", `${Math.max(8, top)}px`);
  }

  return { show, hide: () => box.attr("hidden", true) };
}
