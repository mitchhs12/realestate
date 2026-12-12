// Standalone portfolio example. The original marketplace used Google Maps and Supercluster.
globalThis.VivaSearch = (() => {
  "use strict";

  // Illustrative local currency units per US dollar. Filter before rounding for display.
  const rates = Object.freeze({ USD: 1, PEN: 3.75, COP: 4000 });
  const limaBounds = Object.freeze({ west: -77.065, south: -12.17, east: -76.99, north: -12.10 });

  function toUSD(price, currency) {
    if (!Object.hasOwn(rates, currency) || !Number.isFinite(price) || price < 0) {
      throw new RangeError("Expected a nonnegative price in USD, PEN or COP");
    }
    return price / rates[currency];
  }

  // Eastward distance in degrees. A viewport from 170° to -170° spans 20°.
  function delta(west, lng) {
    const distance = lng - west;
    return distance < 0 ? distance + 360 : distance;
  }

  function contains({ west, south, east, north }, { lat, lng }) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng) ||
        Math.abs(lat) > 90 || Math.abs(lng) > 180 || lat < south || lat > north) {
      return false;
    }
    // The same meridian can be labelled either +180° or -180°.
    const offset = delta(west, lng);
    return offset === 360 || offset <= delta(west, east);
  }

  function filter(listings, { bounds, minBedrooms = 0, minUSD = 0, maxUSD = Infinity } = {}) {
    return listings.filter(item => {
      if (item.bedrooms < minBedrooms || (bounds && !contains(bounds, item))) return false;
      const usd = toUSD(item.price, item.currency);
      return usd >= minUSD && usd <= maxUSD;
    });
  }

  // Linear projection for this schematic only. Group the visible results by screen
  // cell and place each marker at the mean of its projected points.
  function group(listings, { bounds, width, height, cellSize = 64 }) {
    const { west, south, east, north } = bounds;
    const span = delta(west, east);
    const latSpan = north - south;
    if (![width, height, cellSize, span, latSpan].every(n => Number.isFinite(n) && n > 0)) {
      throw new RangeError("Expected positive dimensions, cell size and viewport area");
    }

    const cells = new Map();
    const columnMax = Math.ceil(width / cellSize) - 1;
    const rowMax = Math.ceil(height / cellSize) - 1;
    for (const item of listings) {
      if (!contains(bounds, item)) continue;
      const offset = delta(west, item.lng);
      const x = width * (offset === 360 && span < 360 ? 0 : offset / span);
      const y = height * ((north - item.lat) / latSpan);
      // The inclusive east and south edges belong to the final visible cell.
      const col = Math.min(columnMax, Math.floor(x / cellSize));
      const row = Math.min(rowMax, Math.floor(y / cellSize));
      const key = col + "," + row;
      const cell = cells.get(key) || { x: 0, y: 0, items: [] };
      cell.x += x;
      cell.y += y;
      cell.items.push(item);
      cells.set(key, cell);
    }
    return Array.from(cells.values(), ({ x, y, items }) => ({
      x: x / items.length, y: y / items.length, items
    }));
  }

  return Object.freeze({ rates, limaBounds, toUSD, contains, filter, group });
})();
