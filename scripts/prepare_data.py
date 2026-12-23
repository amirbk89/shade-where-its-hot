"""Builds the small files in data/ that the web page loads.

    pip install pandas pyproj
    python scripts/prepare_data.py "path/to/the/folder/with/our/datasets"

The page itself never needs this script. Run it again only when the datasets change.

It reads
    final_trees_with_district_data.csv                         our merged table, one row per tree
    genus_family_lookup.csv                                    family of each genus
    district_summary.csv                                       one row per district
    district_population_2011-2024.csv                          residents per district and year
    2_geosphere_hot_days_grid/hot_days_vienna_1km_1961-2022.csv
    4_openstreetmap_vienna_bbbike/Wien.gpkg                    district boundaries

and writes
    trees.csv        116,326 street trees: x, y, kind, crown, year, district, street
    kinds.csv        species, German name, genus and family of each kind of tree
    streets.csv      street names
    squares.csv      the 484 squares of the 1 km heat grid with their hot days, 2018 to 2022
    districts.json   boundaries and key figures of the 23 districts
    population.csv   residents per district and year, 2011 to 2024

All coordinates are metres in EPSG:3416, the projection of the heat grid. In it, the 1 km squares
are exact squares, so the page can draw the map without any further projection.
"""
import json
import re
import sqlite3
import struct
import sys
from pathlib import Path

import pandas as pd
from pyproj import Transformer

SOURCE = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("..")
DATA = Path(__file__).resolve().parent.parent / "data"
DATA.mkdir(exist_ok=True)
to_metres = Transformer.from_crs("EPSG:4326", "EPSG:3416", always_xy=True)


# ---------------------------------------------------------------- street trees
def split_name(raw):
    """'Acer platanoides 'Columnare' (Spitzahorn)' -> ('Acer platanoides', 'Spitzahorn').

    Cultivars count as their species. Hybrids that the register names only by cultivar, such as
    Ulmus 'New Horizon', keep that name. Trees named only to genus ('Tilia spec.') have no species.
    """
    german = re.search(r"\(([^)]*)\)\s*$", raw)
    latin = re.sub(r"\s*\([^)]*\)\s*$", "", raw).strip()
    words = latin.split()
    if len(words) < 2 or words[1].rstrip(".") == "spec":
        species = ""
    elif words[1][0] in "'‘":
        species = latin
    elif words[1] in ("x", "×") and len(words) > 2:
        species = f"{words[0]} x {words[2]}"
    else:
        species = " ".join(words[:2])
    return species, german.group(1) if german else ""


trees = pd.read_csv(SOURCE / "final_trees_with_district_data.csv", low_memory=False,
                    usecols=["district", "street_or_site", "area_type", "species", "genus", "planting_year",
                             "crown_class_label", "longitude", "latitude"])
trees = trees[(trees.area_type == "street") & trees.district.notna()].copy()
trees["district"] = trees.district.astype(int)
x, y = to_metres.transform(trees.longitude.values, trees.latitude.values)
trees["x"], trees["y"] = x.astype(int), y.astype(int)               # rounded down, so every tree stays in its 1 km square
trees["year"] = pd.to_numeric(trees.planting_year, errors="coerce").astype("Int64")

labels = ["0-3 m", "4-6 m", "7-9 m", "10-12 m", "13-15 m", "16-18 m", "19-21 m", ">21 m"]
trees["crown"] = trees.crown_class_label.map({label: i + 1 for i, label in enumerate(labels)}).astype("Int64")

# A tree without a genus is unknown, or its site is still waiting for a young tree ("Jungbaum wird gepflanzt").
trees["genus"] = trees.genus.where(trees.genus != "Jungbaum").fillna("")
names = {raw: split_name(raw) for raw in trees.species.unique()}
trees["german"] = trees.species.map(lambda raw: names[raw][1])
trees["planned"] = trees.species.str.startswith("Jungbaum")
trees["species"] = trees.species.map(lambda raw: names[raw][0]).where(trees.genus != "", "")

family = pd.read_csv(SOURCE / "genus_family_lookup.csv").set_index("genus").family
trees["family"] = trees.genus.map(family).fillna("")
missing = sorted(set(trees.genus[trees.genus != ""]) - set(family.index))
assert not missing, f"Add these genera to genus_family_lookup.csv: {missing}"

key = ["species", "genus", "family", "planned"]
kinds = (trees.groupby(key).agg(german=("german", lambda g: g.value_counts().index[0]), trees=("german", "size"))
         .reset_index().sort_values("trees", ascending=False).reset_index(drop=True))
kinds["id"] = kinds.index
trees = trees.merge(kinds[key + ["id"]].rename(columns={"id": "kind"}), on=key)
kinds["note"] = kinds.planned.map({True: "site waiting for a young tree", False: ""})
kinds[["id", "species", "german", "genus", "family", "note"]].to_csv(DATA / "kinds.csv", index=False)

streets = pd.DataFrame({"name": sorted(trees.street_or_site.unique())})
streets.to_csv(DATA / "streets.csv", index_label="id")
trees["street"] = trees.street_or_site.map({name: i for i, name in enumerate(streets.name)})
trees.sort_values(["district", "street", "x", "y"])[["x", "y", "kind", "crown", "year", "district", "street"]].to_csv(
    DATA / "trees.csv", index=False)

# ---------------------------------------------------------------- 1 km squares of the heat grid
grid = pd.read_csv(SOURCE / "2_geosphere_hot_days_grid" / "hot_days_vienna_1km_1961-2022.csv")
squares = (grid[grid.year.between(2018, 2022)].groupby(["x", "y"])
           .agg(hot_days=("hot_days", "mean"), district=("district", "first")).reset_index())
squares["hot_days"] = squares.hot_days.round(1)
squares.to_csv(DATA / "squares.csv", index_label="id")

# ---------------------------------------------------------------- residents per district and year
population = pd.read_csv(SOURCE / "district_population_2011-2024.csv")
population[["district", "year", "population"]].rename(columns={"population": "residents"}).to_csv(
    DATA / "population.csv", index=False)


# ---------------------------------------------------------------- districts
def read_geometry(blob):
    """Outer and inner rings of a GeoPackage multipolygon as lists of (longitude, latitude)."""
    envelope = {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}[(blob[3] >> 1) & 7]
    rings = []

    def read(at):
        order = "<" if blob[at] == 1 else ">"
        kind, count = struct.unpack_from(order + "II", blob, at + 1)
        at += 9
        for _ in range(count):
            if kind % 1000 == 6:                                   # a multipolygon holds polygons
                at = read(at)
            else:                                                  # a polygon holds rings
                points = struct.unpack_from(order + "I", blob, at)[0]
                values = struct.unpack_from(f"{order}{2 * points}d", blob, at + 4)
                rings.append(list(zip(values[::2], values[1::2])))
                at += 4 + 16 * points
        return at

    read(8 + envelope)
    return rings


database = sqlite3.connect(f"file:{(SOURCE / '4_openstreetmap_vienna_bbbike' / 'Wien.gpkg').as_posix()}?mode=ro&immutable=1",
                           uri=True)
rows = database.execute("SELECT other_tags, geom FROM multipolygons "
                        "WHERE boundary = 'administrative' AND admin_level = '9'").fetchall()
shapes = {int(re.search(r'"ref"=>"(\d+)"', tags).group(1)): read_geometry(geom) for tags, geom in rows}

features = []
for d in pd.read_csv(SOURCE / "district_summary.csv").itertuples():
    polygon = []
    for ring in shapes[d.district]:
        xs, ys = to_metres.transform(*zip(*ring))
        points = [[round(a), round(b)] for a, b in zip(xs, ys)]
        polygon.append([p for i, p in enumerate(points) if i == 0 or p != points[i - 1]])
    features.append({"type": "Feature",
                     "properties": {"id": d.district, "name": d.district_name, "residents": d.population_2024,
                                    "area": d.area_km2, "hotDays": d.hot_days_2013_2022,
                                    "hotDaysBefore": d.hot_days_1961_1990},
                     "geometry": {"type": "Polygon", "coordinates": polygon}})
(DATA / "districts.json").write_text(json.dumps({"type": "FeatureCollection", "features": features},
                                                ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

# ---------------------------------------------------------------- summary
print(f"{len(trees):,} street trees, {(trees.species != '').sum():,} with a species, "
      f"{trees.loc[trees.species != '', 'species'].nunique()} species, {trees.planned.sum():,} sites waiting for a tree")
print(f"{len(squares)} squares, {len(features)} districts, {len(population)} population figures, {len(streets):,} streets")
for file in sorted(DATA.glob("*.*")):
    print(f"  {file.name:16} {file.stat().st_size / 1e6:6.2f} MB")
