/* What the user has chosen. Every view reads it, and any view may change it.

     state.district   number of the selected district, 1 to 23
     state.hover      number of the district under the mouse, or null
     state.years      planting years: null for all, or a pair such as [2011, 2024]
     state.squares    ids of the 1 km squares picked in the crown width and heat view (a Set)
     state.kind       kind of tree picked in the tree diversity view, or null,
                      such as { level: "species", name: "Celtis australis" }

     state.set({ district: 10 })   changes something, and all views update
     state.reset()                 back to the start, but the district stays selected

   Call state.set only when the user does something, never inside a view's update function. */

const start = () => ({ hover: null, years: null, squares: new Set(), kind: null });

export function createState(district) {
  const state = { district, ...start() };
  const listeners = [];
  const tell = changed => listeners.forEach(listener => listener(changed));

  state.on = listener => listeners.push(listener);
  state.set = changes => {
    const changed = new Set(Object.keys(changes).filter(name => changes[name] !== state[name]));
    if (changed.size === 0) return;
    Object.assign(state, changes);
    tell(changed);
  };
  state.reset = () => {
    Object.assign(state, start());
    tell(new Set([...Object.keys(start()), "reset"]));
  };
  return state;
}
