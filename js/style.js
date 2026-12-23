/* Colours and number formats for all views, the same as in our reports. */

export const colors = {
  blue: "#2a78d6",            // the main colour: bars, lines, buttons
  orange: "#eb6834",          // only for heat: the nine hottest districts
  grey: "#c3c2b7",            // everything that is not the point of the chart
  selected: "#0b0b0b",        // outline of the selected district
  text: "#0b0b0b",
  textSecondary: "#52514e",   // axis labels and legends
  textMuted: "#898781",       // notes
  grid: "#e4e3dc",            // grid lines
  panel: "#f7f6f2",           // background of a panel
};

// Light to dark, for amounts on the map.
export const blues = ["#cde2fb", "#86b6ef", "#2a78d6", "#104281"];
export const oranges = ["#fbe0d2", "#f8bfa3", "#f2946b", "#eb6834"];

export const whole = d3.format(",.0f");       // 1884.3 -> 1,884
export const one = d3.format(",.1f");         // 32.14  -> 32.1
export const percent = d3.format(".1%");      // 0.1656 -> 16.6%
export const about = n => whole(Math.abs(n) >= 1000 ? Math.round(n / 100) * 100 : Math.round(n / 10) * 10);   // 1884 -> 1,900

// Black or white, whichever is easier to read on this colour.
export const inkOn = color => (d3.lab(color).l > 52 ? colors.text : "#ffffff");
