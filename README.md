# Shade where it's hot

Open the page: https://amirbk89.github.io/shade-where-its-hot/

![The page with Margareten selected: map, crown width and heat, district comparison, tree diversity, planting and population](img/teaser.png)

Vienna had about 27 hot days a year from 2013 to 2022, days that reach 30 °C or more. From 1961 to 1990 there were about 9. Street trees cool the streets with their shade, and Vienna's district councils help decide where new ones are planted. This page helps council members prepare such decisions.

They pick their district, and five linked views answer four questions. Where is it hot, and where are the crowns of the street trees narrow? Does the district have enough street trees for its residents, compared with the other districts? Has planting kept up with population growth since 2011? Does the district rely on a few kinds of tree, so that a single pest could strip its streets of shade?

The page combines the city's tree register, with 116,326 street trees, with heat data on a 1 km grid, population figures and district boundaries. We built it with D3.js for the course Information Visualization at TU Wien in the winter semester 2026.

## Run it on your computer

You need Python 3 and no extra packages.

```
git clone https://github.com/amirbk89/shade-where-its-hot.git
cd shade-where-its-hot
python serve.py
```

The page opens at http://localhost:8000. Opening `index.html` with a double-click does not work, because browsers then refuse to load the data files.

## Team

| Name | Contribution |
| --- | --- |
| Amir Bakhshandeh | Base page, data files, map, tree diversity view |
| Andras Artur Ajanidisz | Crown width and heat view |
| Alexander Teo | Planting and population view |
| Muhammed Tayyab | District comparison view |

## How the code is organised

| File | What it does |
| --- | --- |
| `index.html`, `css/style.css` | The page with one panel per view |
| `js/main.js` | Loads the data, runs the bar at the top and starts the views |
| `js/data.js` | All numbers that the views show, described at the top of the file |
| `js/state.js` | What the user has selected, shared by all views |
| `js/style.js`, `js/tooltip.js` | Colours, number formats and the tooltip |
| `js/views/` | One file per view |
| `data/` | The prepared data |
| `scripts/prepare_data.py` | Makes the files in `data/` from the original datasets |

Every view is a file with one function:

```js
export function create(container, { data, state, tooltip }) {
  // Runs once: draw what never changes into container.
  return function update(changed) {
    // Runs after every change: draw what depends on the selection.
  };
}
```

A view reads the selection, for example `state.district`, and changes it with `state.set({ district: 10 })`. Then every view updates.

## Data

| Dataset | Source | Licence |
| --- | --- | --- |
| Tree register (Baumkataster), 4 November 2026 | [City of Vienna](https://www.data.gv.at/datasets/c91a4635-8b7d-43fe-9b27-d95dec8392a7) | CC BY 4.0 |
| Hot days per year on a 1 km grid, 1961 to 2022 | [GeoSphere Austria](https://doi.org/10.60669/g0yn-ws14) | CC BY 4.0 |
| Residents per district, 2011 to 2024 | [Statistik Austria](https://data.statistik.gv.at/web/meta.jsp?dataset=OGDEXT_AEST_GEMTAB_1) | CC BY 4.0 |
| District boundaries (`data/districts.json`) | © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) | ODbL 1.0 |

We keep only street trees and merge cultivars into their species. The heat grid is estimated from weather stations, so it shows the broad pattern across the city and not single streets. In 1,950 of the 116,326 entries, the register names a site that is still waiting for a young tree. They count as street trees here.

The charts use [D3.js](https://d3js.org) 7.9.2 (ISC licence), which is included in `js/lib/`.
