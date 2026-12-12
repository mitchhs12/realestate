// All interactions operate on the bundled fixtures, with no network or storage.
(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const { rates, filter, group, toUSD, limaBounds } = globalThis.VivaSearch;
  const bounds = {
    Lima: limaBounds,
    "Bogotá": { west: -74.107, south: 4.61, east: -73.98, north: 4.74 },
    Cusco: { west: -72.005, south: -13.54, east: -71.941, north: -13.486 }
  };
  const controls = byId("filters");
  const city = byId("city");
  const currency = byId("currency");
  const budget = byId("budget");
  const beds = byId("beds");
  const split = byId("split");
  const map = byId("map");
  const pins = byId("pins");
  const homes = byId("homes");
  const sort = byId("sort");
  const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
  const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
  let selected = null;
  let ascending = true;

  function compareRoom() {
    const value = Number(split.value);
    byId("compare").style.setProperty("--split", value + "%");
    split.setAttribute("aria-valuetext", value + "% original photo, " + (100 - value) + "% AI concept");
    document.querySelector(".before").hidden = value < 26;
    document.querySelector(".after").hidden = value > 70;
  }

  const original = document.querySelector(".original");
  const concept = document.querySelector(".concept");
  const scenes = {
    room: [original.alt, concept.alt],
    exterior: [
      "Original brick house with a covered patio and a lawn.",
      "AI design concept with a timber facade, warm lighting and a pool."
    ]
  };
  const sceneButtons = document.querySelectorAll("[data-scene]");
  for (const button of sceneButtons) {
    button.addEventListener("click", () => {
      const scene = button.dataset.scene;
      for (const element of sceneButtons) {
        element.setAttribute("aria-pressed", String(element === button));
      }
      original.src = "assets/" + scene + "-original.jpg";
      concept.src = "assets/" + scene + "-concept.jpg";
      [original.alt, concept.alt] = scenes[scene];
      split.value = "45";
      compareRoom();
    });
  }

  function price(usd, short = false) {
    const converted = usd * rates[currency.value];
    return currency.value + " " + (short ? compact : number).format(converted);
  }

  function text(tag, value, className) {
    const node = document.createElement(tag);
    node.textContent = value;
    if (className) node.className = className;
    return node;
  }

  function selectHome(home) {
    selected = home;
    for (const row of homes.querySelectorAll(".home")) {
      row.setAttribute("aria-pressed", String(row.dataset.id === home?.id));
    }
    for (const pin of pins.children) {
      pin.setAttribute("aria-pressed", String(pin.dataset.ids.split(" ").includes(home?.id)));
    }
    byId("selection").textContent = home
      ? home.name + " · " + home.district + " · " + price(toUSD(home.price, home.currency))
      : "No homes match these filters.";
    const current = pins.querySelector('[aria-pressed="true"]');
    byId("map-tip").textContent = current?.classList.contains("multiple")
      ? "Select the highlighted marker again to see the next home in this group."
      : home ? "Select a home or a marker to match it to the map." : "Try a higher budget or fewer bedrooms.";
  }

  function listing(home) {
    const row = text("button", "", "home");
    row.type = "button";
    row.dataset.id = home.id;
    const info = text("span", "");
    const rooms = home.bedrooms === 0 ? "Studio" : home.bedrooms + (home.bedrooms === 1 ? " bedroom" : " bedrooms");
    info.append(text("strong", home.name), text("small", home.district + " · " + rooms));
    const cost = text("span", "", "cost");
    cost.append(text("strong", price(toUSD(home.price, home.currency))));
    const listedPrice = home.currency + " " + number.format(home.price);
    cost.append(text("small", home.currency === currency.value ? home.type : "Listed in " + home.currency));
    cost.title = "Original sample price · " + listedPrice;
    row.append(info, cost);
    row.addEventListener("click", () => selectHome(home));
    return row;
  }

  function marker({ x, y, items }) {
    const multiple = items.length > 1;
    const label = multiple ? items.length + " homes" : price(toUSD(items[0].price, items[0].currency), true);
    const pin = text("button", label, multiple ? "pin multiple" : "pin");
    pin.type = "button";
    pin.style.left = (100 * x / 640) + "%";
    pin.style.top = (100 * y / 400) + "%";
    pin.dataset.ids = items.map(item => item.id).join(" ");
    const names = items.map(item => item.name).join(", ");
    pin.setAttribute("aria-label", multiple ? "Cycle between " + names : names + " · " + label);
    pin.title = names;
    pin.addEventListener("click", () => {
      const index = items.findIndex(home => home.id === selected?.id);
      selectHome(items[(index + 1) % items.length]);
    });
    return pin;
  }

  function render() {
    for (const option of budget.options) {
      if (option.value) option.textContent = price(Number(option.value));
    }
    const view = bounds[city.value];
    const matches = filter(globalThis.VivaListings, {
      bounds: view,
      minBedrooms: Number(beds.value),
      maxUSD: budget.value === "" ? Infinity : Number(budget.value)
    });
    matches.sort((a, b) => (ascending ? 1 : -1) * (toUSD(a.price, a.currency) - toUSD(b.price, b.currency)));
    const clusters = group(matches, { bounds: view, width: 640, height: 400 });
    map.dataset.city = city.value;
    map.setAttribute("aria-label", "Schematic area of " + city.value);
    byId("map-name").textContent = city.value;
    byId("matches").textContent = matches.length + (matches.length === 1 ? " home" : " homes");
    sort.textContent = ascending ? "Price ↑" : "Price ↓";
    sort.setAttribute("aria-label", ascending ? "Sort prices from highest to lowest" : "Sort prices from lowest to highest");
    sort.disabled = matches.length < 2;
    pins.replaceChildren(...clusters.map(marker));
    homes.replaceChildren(...matches.map(listing));
    if (!matches.length) {
      const empty = text("div", "", "empty");
      const clear = text("button", "Clear price and bedroom filters", "text-button");
      clear.type = "button";
      clear.addEventListener("click", () => {
        budget.value = "";
        beds.value = "0";
        render();
        budget.focus();
      });
      empty.append(text("p", "No matching homes in " + city.value + "."), clear);
      homes.append(empty);
    }
    selectHome(matches.find(item => item.id === selected?.id) ?? matches[0]);
  }

  byId("rates").textContent = "Illustrative exchange rates for this demo only. USD 1 = PEN " +
    rates.PEN.toFixed(2) + " = COP " + number.format(rates.COP) + ".";
  split.addEventListener("input", compareRoom);
  controls.addEventListener("change", render);
  controls.addEventListener("submit", event => event.preventDefault());
  controls.addEventListener("reset", () => {
    ascending = true;
    selected = null;
    // The browser resets the native form values after dispatching the reset event.
    setTimeout(render, 0);
  });
  sort.addEventListener("click", () => {
    ascending = !ascending;
    render();
  });
  compareRoom();
  render();
})();
