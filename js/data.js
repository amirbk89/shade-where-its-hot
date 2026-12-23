/* Loads the files in data/ and turns them into the objects that all views share.
   The numbers are the same as in our proposal, so please take them from here and don't compute them again.

     data.trees          the 116,326 street trees
                         { x, y, species, german, genus, family, crown, crownWidth, year, district, street, square, planned }
     data.districts      the 23 districts
                         { id, name, label, residents, area, hotDays, hotDaysBefore, isHot, trees,
                           treesPer1000, treesPerKm2, rankPer1000, rankPerKm2, missing, centre, shape }
     data.district(5)    one district by its number
     data.vienna         the whole city { residents, area, trees, treesPer1000, treesPerKm2 }

   The rest depends on the planting years, so pass state.years:

     data.treesIn(years)                       the street trees planted in those years
     data.squaresIn(years)                     the 1 km squares { id, x, y, hotDays, trees, crownWidth, enough, districts }
     data.mediansIn(years)                     medians of the squares with enough trees { hotDays, crownWidth }
     data.crownWidthIn(years)                  average crown width per district, a Map from number to metres
     data.kindsIn(years, district, "species")  the district's kinds of tree, most common first
                                               { name, german, trees, share, shareVienna, isOver }
     data.shareIn(years, kind)                 share of one kind per district, a Map from number to share
     data.plantingIn(years)                    trees planted against trees needed since 2011
                                               { from, to, rate, districts }, or null for less than two years

   Coordinates are metres, x to the east and y to the north. Unknown values are null. */

export const CROWN_CLASSES = ["0–3 m", "4–6 m", "7–9 m", "10–12 m", "13–15 m", "16–18 m", "19–21 m", "over 21 m"];
const CROWN_WIDTHS = [1.5, 5, 8, 11, 14, 17, 20, 23];                    // the middle of each class, in metres
export const LIMITS = { species: 0.1, genus: 0.2, family: 0.3 };         // the 10-20-30 rule
const ENOUGH_TREES = 30;                                                 // fewer trees give no reliable average
const FIRST_YEAR = 2011, LAST_YEAR = 2024;                               // years with population figures
const HOTTEST = 9;                                                       // size of the group of hottest districts

export async function loadData() {
  const [rows, kinds, streets, grid, map, population] = await Promise.all([
    d3.csv("data/trees.csv", d => ({
      x: +d.x, y: +d.y, kind: +d.kind, crown: +d.crown || null, year: +d.year || null, district: +d.district, street: +d.street,
    })),
    d3.csv("data/kinds.csv"),
    d3.csv("data/streets.csv"),
    d3.csv("data/squares.csv", d3.autoType),
    d3.json("data/districts.json"),
    d3.csv("data/population.csv", d3.autoType),
  ]);

  // ---------------------------------------------------------------- trees
  const kilometre = (x, y) => `${Math.floor(x / 1000)} ${Math.floor(y / 1000)}`;
  const squareAt = new Map(grid.map(s => [kilometre(s.x, s.y), s.id]));
  const trees = rows.map(t => {
    const kind = kinds[t.kind];
    return {
      x: t.x, y: t.y,
      species: kind.species || null, german: kind.german, genus: kind.genus || null, family: kind.family || null,
      crown: t.crown, crownWidth: t.crown && CROWN_WIDTHS[t.crown - 1],
      year: t.year, district: t.district, street: streets[t.street].name, square: squareAt.get(kilometre(t.x, t.y)),
      planned: kind.note !== "",                                         // the site is still waiting for a young tree
    };
  });
  const germanName = new Map(kinds.filter(k => k.species).map(k => [k.species, k.german]));

  // ---------------------------------------------------------------- districts
  const treesOf = d3.group(trees, t => t.district);
  const districts = map.features.map(({ properties, geometry }) => {
    const own = treesOf.get(properties.id);
    return {
      ...properties, label: `${properties.id} ${properties.name}`, shape: geometry, trees: own.length,
      treesPer1000: own.length / properties.residents * 1000, treesPerKm2: own.length / properties.area,
      centre: [d3.mean(own, t => t.x), d3.mean(own, t => t.y)],          // the middle of its street trees
    };
  });
  const vienna = {
    residents: d3.sum(districts, d => d.residents), area: d3.sum(districts, d => d.area), trees: trees.length,
  };
  vienna.treesPer1000 = vienna.trees / vienna.residents * 1000;
  vienna.treesPerKm2 = vienna.trees / vienna.area;

  const rank = (list, value) => {
    const order = d3.sort(list, d => -value(d));
    return d => order.indexOf(d) + 1;
  };
  const byHeat = rank(districts, d => d.hotDays);
  const byResidents = rank(districts, d => d.treesPer1000), byArea = rank(districts, d => d.treesPerKm2);
  for (const d of districts) {
    d.isHot = byHeat(d) <= HOTTEST;
    d.rankPer1000 = byResidents(d);
    d.rankPerKm2 = byArea(d);
    d.missing = vienna.treesPer1000 * d.residents / 1000 - d.trees;      // trees short of Vienna's rate, negative if above it
  }
  const byId = new Map(districts.map(d => [d.id, d]));

  // ---------------------------------------------------------------- the same for chosen planting years
  // With no years chosen, trees without a planting year count too.
  const treesIn = remember(years => (years ? trees.filter(t => t.year >= years[0] && t.year <= years[1] && t.year) : trees));

  const squaresIn = remember(years => {
    const treesOnSquare = d3.group(treesIn(years), t => t.square);
    return grid.map(({ id, x, y, hot_days: hotDays }) => {
      const here = treesOnSquare.get(id) ?? [];
      return {
        id, x, y, hotDays, trees: here.length, enough: here.length >= ENOUGH_TREES,
        crownWidth: d3.mean(here, t => t.crownWidth) ?? null,
        districts: d3.rollup(here, v => v.length, t => t.district),      // number of trees per district
      };
    });
  });

  const mediansIn = remember(years => {
    const reliable = squaresIn(years).filter(s => s.enough);
    return { hotDays: d3.median(reliable, s => s.hotDays), crownWidth: d3.median(reliable, s => s.crownWidth) };
  });

  const crownWidthIn = remember(years => d3.rollup(treesIn(years), v => d3.mean(v, t => t.crownWidth), t => t.district));

  // Every street tree counts in the total, also those without a known species.
  const countKinds = remember((years, level) => {
    const chosen = treesIn(years);
    return {
      inDistrict: d3.rollup(chosen, v => v.length, t => t.district, t => t[level]),
      total: d3.rollup(chosen, v => v.length, t => t.district),
      inVienna: d3.rollup(chosen, v => v.length, t => t[level]),
      totalVienna: chosen.length,
    };
  });

  function kindsIn(years, district, level) {
    const { inDistrict, total, inVienna, totalVienna } = countKinds(years, level);
    const kindsHere = Array.from(inDistrict.get(district) ?? []).filter(([name]) => name !== null);
    return d3.sort(kindsHere, ([, count]) => -count).map(([name, count]) => ({
      name, german: germanName.get(name) ?? null, trees: count,
      share: count / total.get(district), shareVienna: inVienna.get(name) / totalVienna,
      isOver: count / total.get(district) > LIMITS[level],
    }));
  }

  function shareIn(years, kind) {
    const { inDistrict, total } = countKinds(years, kind.level);
    return new Map(districts.map(d => [d.id, (inDistrict.get(d.id)?.get(kind.name) ?? 0) / (total.get(d.id) ?? 1)]));
  }

  // ---------------------------------------------------------------- planting and population
  const plantedIn = d3.rollup(trees.filter(t => t.year >= FIRST_YEAR && t.year <= LAST_YEAR), v => v.length,
                              t => t.district, t => t.year);
  const residentsIn = d3.rollup(population, ([row]) => row.residents, d => d.district, d => d.year);

  const plantingIn = remember(years => {
    const from = Math.max(FIRST_YEAR, years?.[0] ?? FIRST_YEAR), to = Math.min(LAST_YEAR, years?.[1] ?? LAST_YEAR);
    if (to - from < 1) return null;
    const added = (id, year) => residentsIn.get(id).get(year) - residentsIn.get(id).get(from);
    const planted = (id, year) => d3.sum(d3.range(from, year + 1), y => plantedIn.get(id).get(y) ?? 0);
    const perResident = d3.sum(districts, d => planted(d.id, to)) / d3.sum(districts, d => added(d.id, to));

    const result = districts.map(({ id, label, isHot }) => {
      const byYear = d3.range(from, to + 1).map(year => {
        const needed = Math.max(0, added(id, year)) * perResident;       // none if the district lost residents
        return { year, planted: planted(id, year), needed, gap: planted(id, year) - needed };
      });
      const residents = added(id, to), { planted: total, needed, gap } = byYear.at(-1);
      return { id, label, isHot, added: residents, planted: total, needed, gap,
               per1000: residents > 0 ? total / residents * 1000 : null, byYear };
    });
    const byGap = rank(result, d => d.gap);
    for (const d of result) d.rank = byGap(d);                           // 1 = furthest ahead of Vienna's pace
    return { from, to, rate: perResident * 1000, districts: result };
  });

  // ---------------------------------------------------------------- the edges of the map
  const corners = districts.flatMap(d => d.shape.coordinates[0]);
  const bounds = { west: d3.min(corners, p => p[0]), east: d3.max(corners, p => p[0]),
                   south: d3.min(corners, p => p[1]), north: d3.max(corners, p => p[1]) };

  return {
    trees, districts, vienna, bounds, district: id => byId.get(id),
    treesIn, squaresIn, mediansIn, crownWidthIn, kindsIn, shareIn, plantingIn,
  };
}

// Keeps recent results, so several views can ask for the same numbers without computing them again.
function remember(compute) {
  const results = new Map();
  return (...question) => {
    const key = JSON.stringify(question);
    if (!results.has(key)) {
      if (results.size >= 30) results.clear();
      results.set(key, compute(...question));
    }
    return results.get(key);
  };
}
