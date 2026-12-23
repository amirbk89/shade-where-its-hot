/* Map (RQ2: where is it hot, and where are the crowns narrow?)                                     Amir

   Finished   District mode with its metrics and tooltip. The legend and the metric menu for all three modes.
              Selecting a district by click and outlining the one under the mouse, also in all modes.
              The frames (all of Vienna, 25, 9, 4 or 1 km²) with + and −, and the arrows.
              The share of a kind of tree that was picked in the tree diversity view.

   To build   1. drawSquares(fill) for grid mode: one rect per 1 km square. fill(square) gives its colour.
              2. drawTrees(fill) for tree mode, in the 9, 4 and 1 km² frames only: one circle per street tree, sized by
                 crown width (0–3 m, 4–6 m, 7 m or more), on top of the squares coloured by hot days. Draw these squares
                 with the opacity PALE, like the legend, so the trees stand out. Add the three circle sizes to the legend.
                 This is the view with several data layers that the assignment asks for, so it can't be left out.
                 A 9 km² frame holds up to about 8,600 street trees, which SVG circles can handle.
              3. In every mode, an outline around the squares in state.squares. They are picked in the
                 crown width and heat view.
              4. A tooltip for squares and one for trees (species, street, crown width, planting year).
              5. Roads come last, and only if there is time.
              When a mode works, set ready to true in MODES, and its button can be clicked.

   Data       data.squaresIn(state.years) and data.treesIn(state.years), see js/data.js.
              x(tree.x) and y(tree.y) turn metres into pixels. A square reaches from x - 500 to x + 500. */

import { colors, blues, oranges, whole, one, percent, inkOn } from "../style.js";
import { LIMITS } from "../data.js";

const MODES = [
  { id: "district", label: "District", ready: true },
  { id: "grid", label: "Grid", ready: false },
  { id: "tree", label: "Tree", ready: false },
];

// The breaks between the classes lie near the quartiles and never change, so a colour always means the same.
const METRICS = {
  hotDays: {
    label: "Hot days per year", colors: oranges,
    district: { breaks: [25, 28.5, 31.5], note: "Average of 2013 to 2022. The darkest class is the nine hottest districts, orange in every view." },
    square: { breaks: [28, 30, 32], note: "Average of 2018 to 2022." },
  },
  crownWidth: {
    label: "Average crown width (m)", colors: blues,
    district: { breaks: [4.5, 4.9, 5.3], note: "Wider crowns give more shade." },
    square: { breaks: [4.2, 5.6], note: "Wider crowns give more shade. Grey: fewer than 30 street trees." },
  },
  treesPer1000: {
    label: "Street trees per 1,000 residents", colors: blues,
    district: { breaks: [35, 55, 70], note: "Vienna as a whole has 58. Counts every street tree, whatever its planting year." },
    // Residents are only known per district, so there are no classes for squares and grid mode leaves this metric out.
  },
  treesPerKm2: {
    label: "Street trees per km²", colors: blues,
    district: { breaks: [275, 500, 650], note: "Vienna as a whole has 280. Counts every street tree, whatever its planting year." },
    square: { breaks: [100, 300, 500], note: "Street trees on the square." },
  },
};

const FRAMES = [null, 5, 3, 2, 1];                // side of the frame in km, null for all of Vienna
const LARGEST_TREE_FRAME = 3;                     // in larger frames, single trees would merge into a blob
const PALE = 0.35;                                // opacity of the squares under the trees

// The map's own settings. They live outside create(), so they survive a change of the window size.
const start = { metric: "hotDays", mode: "district", side: null, west: 0, south: 0, kind: null };
const own = { ...start };

const isAllowed = side => side !== undefined && (own.mode !== "tree" || (side !== null && side <= LARGEST_TREE_FRAME));

export function create(container, { data, state, tooltip }) {
  const root = d3.select(container).classed("map-view", true);

  // ---------------------------------------------------------------- menu and buttons
  const controls = root.append("div").attr("class", "controls");
  const menu = controls.append("label").text("Metric ").append("select")
      .on("change", event => { own.metric = event.target.value; draw(); });
  const modes = controls.append("div").attr("class", "buttons")
    .selectAll("button").data(MODES).join("button")
      .text(d => d.label)
      .property("disabled", d => !d.ready)
      .attr("title", d => (d.ready ? null : "Not built yet"))
      .on("click", (event, d) => {
        own.mode = d.id;
        if (isAllowed(own.side)) draw();
        else setFrame(LARGEST_TREE_FRAME);
      });

  const body = root.append("div").attr("class", "body");
  const canvas = body.append("div").attr("class", "canvas");
  const side = body.append("div").attr("class", "side");
  const legend = side.append("div").attr("class", "legend");

  const frames = side.append("div").attr("class", "frames");
  frames.append("span").text("Frame (km²)");
  const frameButtons = frames.append("div").attr("class", "buttons")
    .selectAll("button").data(FRAMES).join("button")
      .text(d => (d ? d * d : "All"))
      .on("click", (event, d) => setFrame(d));

  const moves = side.append("div").attr("class", "moves");
  const arrows = moves.append("div").attr("class", "arrows").selectAll("button")
    .data([["↑", 0, 1, "up"], ["←", -1, 0, "left"], ["→", 1, 0, "right"], ["↓", 0, -1, "down"]]).join("button")
      .attr("class", d => d[3]).attr("aria-label", d => `Move the frame ${d[3]}`).text(d => d[0])
      .on("click", (event, [, east, north]) => {
        placeFrame(own.west + east * own.side * 1000, own.south + north * own.side * 1000);
        draw();
      });
  const nextFrame = step => FRAMES[FRAMES.indexOf(own.side) + step];
  const zoom = moves.append("div").attr("class", "zoom").selectAll("button")
    .data([["+", 1, "Smaller frame"], ["−", -1, "Larger frame"]]).join("button")
      .attr("aria-label", d => d[2]).text(d => d[0])
      .on("click", (event, d) => setFrame(nextFrame(d[1])));

  // ---------------------------------------------------------------- the layers of the map, from bottom to top
  const { width, height } = canvas.node().getBoundingClientRect();
  const svg = canvas.append("svg").attr("width", width).attr("height", height)
      .attr("role", "img").attr("aria-label", "Map of Vienna's 23 districts");
  const cutout = svg.append("clipPath").attr("id", "map-cutout").append("rect");
  const inside = svg.append("g").attr("clip-path", "url(#map-cutout)");
  const [outlineLayer, squareLayer, treeLayer, districtLayer, labelLayer, selectionLayer] =
    d3.range(6).map(() => inside.append("g"));
  const border = svg.append("rect").attr("fill", "none").attr("stroke", colors.grey);
  const scaleBar = svg.append("g").attr("fill", colors.textSecondary).attr("font-size", 12);

  // From metres to pixels: x(tree.x) and y(tree.y) place a tree on the map.
  const x = d3.scaleLinear(), y = d3.scaleLinear();
  const path = d3.geoPath(d3.geoTransform({ point(east, north) { this.stream.point(x(east), y(north)); } }));

  outlineLayer.selectAll("path").data(data.districts).join("path")
      .attr("fill", "none").attr("stroke", colors.textSecondary).attr("stroke-width", 3);
  const districts = districtLayer.selectAll("path").data(data.districts).join("path").attr("stroke-width", 1.25);
  const labels = labelLayer.selectAll("text").data(data.districts).join("text")
      .attr("text-anchor", "middle").attr("dy", "0.35em").attr("font-size", 12)
      .attr("paint-order", "stroke").attr("stroke-width", 3).style("pointer-events", "none")
      .text(d => d.id);
  selectionLayer.attr("fill", "none").attr("stroke", colors.selected).attr("stroke-linejoin", "round")
      .style("pointer-events", "none");
  const hovered = selectionLayer.append("path").attr("stroke-width", 1.75);
  const selected = selectionLayer.append("path").attr("stroke-width", 3);

  // Selecting and outlining districts works in every mode, whatever is drawn on the map.
  function districtUnder(event) {
    const [px, py] = d3.pointer(event, svg.node()), place = [x.invert(px), y.invert(py)];
    return data.districts.find(d => d3.polygonContains(d.shape.coordinates[0], place));
  }
  inside.style("cursor", "pointer")
      .on("click", event => {
        const district = districtUnder(event);
        own.stay = true;                                                  // a click on the map does not move the map
        if (district) state.set({ district: district.id });
        own.stay = false;
      })
      .on("pointermove", event => {
        const district = districtUnder(event);
        state.set({ hover: district?.id ?? null });
        if (own.mode !== "district") return;                              // squares and trees have their own tooltips
        if (district) describeDistrict(event, district);
        else tooltip.hide();
      })
      .on("pointerleave", () => { state.set({ hover: null }); tooltip.hide(); });

  function describeDistrict(event, d) {
    const crownWidth = data.crownWidthIn(state.years).get(d.id);
    const lines = [
      ["Hot days a year", one(d.hotDays)],
      ["Average crown width", crownWidth ? `${one(crownWidth)} m` : "unknown"],
      ["Street trees per 1,000 residents", whole(d.treesPer1000)],
      ["Street trees per km²", whole(d.treesPerKm2)],
    ];
    if (own.kind) lines.push([`Share of ${own.kind.name}`, percent(data.shareIn(state.years, own.kind).get(d.id))]);
    tooltip.show(event, d.label, lines);
  }

  // ---------------------------------------------------------------- the frame
  function setFrame(km) {
    own.side = km;
    if (km) centreOn(data.district(state.district));
    draw();
  }

  // Puts the south-west corner of the frame there, on the nearest corner of a 1 km square and not beyond Vienna.
  function placeFrame(west, south) {
    const half = own.side * 500, { bounds } = data;
    const snap = (value, low, high) => Math.round(Math.min(Math.max(value, low - half), high - half) / 1000) * 1000;
    own.west = snap(west, bounds.west, bounds.east);
    own.south = snap(south, bounds.south, bounds.north);
  }
  const centreOn = ({ centre: [east, north] }) => placeFrame(east - own.side * 500, north - own.side * 500);
  const isInFrame = ({ centre: [east, north] }) =>
    east > own.west && east < own.west + own.side * 1000 && north > own.south && north < own.south + own.side * 1000;

  // Fits the frame, or all of Vienna, into the panel.
  function fitFrame() {
    const margin = 300, { bounds } = data;
    const [west, east, south, north] = own.side
      ? [own.west, own.west + own.side * 1000, own.south, own.south + own.side * 1000]
      : [bounds.west - margin, bounds.east + margin, bounds.south - margin, bounds.north + margin];
    const pixels = Math.min((width - 2) / (east - west), (height - 2) / (north - south));      // per metre
    const w = (east - west) * pixels, h = (north - south) * pixels;
    const left = (width - w) / 2, top = (height - h) / 2;
    x.domain([west, east]).range([left, left + w]);
    y.domain([south, north]).range([top + h, top]);
    for (const rect of [cutout, border]) rect.attr("x", left).attr("y", top).attr("width", w).attr("height", h);
    border.attr("visibility", own.side ? "visible" : "hidden");

    // Each label sits in the middle of the part of its district that is visible.
    const visible = d3.geoPath(d3.geoIdentity().reflectY(true).scale(pixels)
      .translate([left - west * pixels, top + h + south * pixels]).clipExtent([[left, top], [left + w, top + h]]));
    labels.each(function (d) {
      const [cx, cy] = visible.centroid(d.shape);
      d3.select(this).attr("visibility", isNaN(cx) ? "hidden" : null).attr("x", cx || 0).attr("y", cy || 0);
    });

    const metres = { 1: 200, 2: 500, 3: 1000, 5: 1000 }[own.side] ?? 5000, length = metres * pixels;
    scaleBar.html("").attr("transform", `translate(${own.side ? left + 10 : 6},${top + h - 14})`);
    scaleBar.append("rect").attr("x", -6).attr("y", -10).attr("width", length + 52).attr("height", 20)
        .attr("fill", colors.panel).attr("opacity", 0.85);
    scaleBar.append("rect").attr("y", -1).attr("width", length).attr("height", 3);
    scaleBar.append("text").attr("x", length + 7).attr("dy", "0.35em").text(metres < 1000 ? `${metres} m` : `${metres / 1000} km`);
  }

  // ---------------------------------------------------------------- colours and legend
  function currentClasses() {
    if (own.metric === "kind") {                                          // picked in the tree diversity view
      const limit = LIMITS[own.kind.level], share = data.shareIn(state.years, own.kind), rounded = d3.format(".0%");
      return {
        title: `Share of ${own.kind.name}`, value: d => share.get(d.id),
        breaks: [limit / 2, limit + 1e-9],                                // exactly at the limit is still within it
        colors: ["#ffffff", colors.grey, colors.blue],
        names: [`under ${rounded(limit / 2)}`, `${rounded(limit / 2)} to ${rounded(limit)}`, `over the ${rounded(limit)} limit`],
        note: `At most ${rounded(limit)} of a district's street trees should be of one ${own.kind.level}.`,
      };
    }
    const metric = METRICS[own.metric], isDistrictMode = own.mode === "district";
    const { breaks, note } = isDistrictMode ? metric.district : metric.square;
    const crownWidths = data.crownWidthIn(state.years);
    const values = {
      crownWidth: d => (isDistrictMode ? crownWidths.get(d.id) : d.enough ? d.crownWidth : null),
      treesPerKm2: d => (isDistrictMode ? d.treesPerKm2 : d.trees),       // a square is exactly 1 km²
    };
    return {
      title: metric.label, note, breaks, colors: metric.colors.slice(0, breaks.length + 1),
      value: values[own.metric] ?? (d => d[own.metric]),
      names: [`under ${breaks[0]}`, ...d3.pairs(breaks, (a, b) => `${a} to ${b}`), `${breaks.at(-1)} or more`],
    };
  }

  function drawLegend({ title, note, names, colors: fills }) {
    legend.html("").append("h3").text(title);
    const rows = legend.selectAll("div").data(fills).join("div");
    rows.append("i").style("background", d => d).style("opacity", own.mode === "tree" ? PALE : null);
    rows.append("span").text((d, i) => names[i]);
    legend.append("p").text(note);
  }

  // ---------------------------------------------------------------- drawing
  function draw() {
    const isDistrictMode = own.mode === "district";
    const options = Object.entries(METRICS).filter(([, metric]) => isDistrictMode || metric.square)
      .map(([id, { label }]) => ({ id, label }));
    if (own.kind && isDistrictMode) options.push({ id: "kind", label: `Share of ${own.kind.name}` });
    if (!options.some(d => d.id === own.metric) || own.mode === "tree") own.metric = "hotDays";
    menu.selectAll("option").data(options).join("option").attr("value", d => d.id).text(d => d.label);
    menu.property("value", own.metric).property("disabled", own.mode === "tree");
    modes.classed("on", d => d.id === own.mode).attr("aria-pressed", d => d.id === own.mode);
    frameButtons.classed("on", d => d === own.side).attr("aria-pressed", d => d === own.side)
        .property("disabled", d => !isAllowed(d));
    arrows.property("disabled", !own.side);
    zoom.property("disabled", d => !isAllowed(nextFrame(d[1])));

    fitFrame();
    const classes = currentClasses();
    const color = d3.scaleThreshold(classes.breaks, classes.colors);
    const fill = d => (classes.value(d) == null ? colors.grid : color(classes.value(d)));
    drawLegend(classes);

    outlineLayer.selectAll("path").attr("d", d => path(d.shape));
    districts.attr("d", d => path(d.shape))
        .attr("fill", isDistrictMode ? fill : "none")
        .attr("stroke", isDistrictMode ? (own.metric === "kind" ? colors.textMuted : "#ffffff") : colors.textSecondary);
    labels.attr("fill", d => (isDistrictMode ? inkOn(fill(d)) : colors.text))
        .attr("stroke", isDistrictMode ? null : "#ffffff");               // a white edge, to stay readable on squares and trees

    squareLayer.html("");
    treeLayer.html("");
    if (own.mode === "grid") drawSquares(fill);
    if (own.mode === "tree") drawTrees(fill);
    drawSelection();
  }

  function drawSquares(fill) {
    // To build: grid mode, drawn into squareLayer
  }

  function drawTrees(fill) {
    // To build: tree mode, drawn into treeLayer
  }

  function drawSelection() {
    selected.attr("d", path(data.district(state.district).shape));
    hovered.attr("d", state.hover ? path(data.district(state.hover).shape) : null);
  }

  // ---------------------------------------------------------------- after every change
  return function update(changed) {
    if (changed.has("reset")) Object.assign(own, start);
    if (state.kind !== own.kind) {                                        // a kind of tree was picked, or taken back
      own.kind = state.kind;
      own.metric = own.kind ? "kind" : start.metric;
      if (own.kind) own.mode = "district";                                // the share is counted per district
    }
    const district = data.district(state.district);
    if (changed.has("district") && own.side && !own.stay && !isInFrame(district)) centreOn(district);
    if (changed.size === 1 && changed.has("hover")) drawSelection();
    else draw();
  };
}
