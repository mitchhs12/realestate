![Viva Ideal — Property search across borders. The original marketplace homepage is shown on the right.](docs/images/overview.jpg)

I founded **Viva Ideal** to help people buy a home in Latin America from abroad. A buyer in Germany could browse in German, set a budget in euros and see how a Colombian seller’s asking price fit that budget.

Over six months I built the marketplace with **Next.js, TypeScript and PostgreSQL**, from map search and listing uploads to Stripe subscriptions and an AI redesign prototype. The venture has ended. This repository preserves the application and includes an offline demo.

[Try the demo](#run-the-offline-demo) · [Search architecture](#one-map-two-queries) · [Engineering notes](docs/engineering.md)

## Finding a home in another currency

A listing for **PEN 637,500** in Lima and one for **COP 680 million** in Bogotá both fit a **USD 170,000** budget at the demo’s sample rates. Switch the display currency and the same homes stay in range.

![Offline demo of Lima, showing price and bedroom filters, clustered markers and six fictional homes.](docs/images/search.png)

*The demo recreates the search interaction with fictional listings and a schematic map. The original application used Google Maps.*

The [listing form](src/app/%5Blocale%5D/sell/%5BhomeId%5D/price/Price.tsx) kept the seller’s amount and currency alongside a USD snapshot. The [search query](src/app/%5Blocale%5D/search/actions.ts) converted the buyer’s budget to USD. That made one price range work across listings, but a saved conversion could drift as rates changed.

## One map, two queries

![Search architecture. Prisma supplies filtered points for browser clustering and a separate viewport query for the listing cards.](docs/images/search-architecture.svg)

I separated [marker clustering](src/hooks/use-supercluster.ts) from [listing retrieval](src/components/CombinedSearchPage/index.tsx). The browser could redraw clusters at each zoom level from the same GeoJSON. For the cards, the map waited 600 ms after movement before querying the new bounds. That saved repeated work while dragging, at the cost of loading more points up front.

## What happens after the search

| Product decision | Implementation |
| --- | --- |
| Let buyers read a listing in their language | [16 interface dictionaries](src/locales/server.ts) cover 774 strings each. A separate [translation route](src/app/api/translate/route.ts) batches the title, municipality and description for Google Cloud Translation. |
| Charge once for a seller’s details | The [contact endpoint](src/app/api/contactData/route.ts) records the unlock and deducts a credit in one transaction. A [unique buyer–property pair](prisma/schema.prisma#L130-L141) prevents duplicate unlocks. |
| Connect billing to product access | A [Stripe webhook](src/app/api/webhooks/checkout/route.ts) verifies signatures and applies the plan’s contact and listing credits when an invoice is paid. |
| Handle photo-heavy listings | The [upload form](src/app/%5Blocale%5D/sell/%5BhomeId%5D/photos/Photos.tsx) compresses photos in the browser. The [server action](src/app/%5Blocale%5D/sell/sell-actions.ts) checks ownership and plan limits before uploading to Amazon S3. |

## Could this room look different?

I prototyped a [side-by-side redesign tool](src/components/InteriorAI/Content/index.tsx) so buyers could explore a property’s potential. The original photo stays available for comparison.

<p align="center">
  <img src="docs/images/compare.jpg" width="640" alt="Living room from Viva Ideal’s brochure, with the original on the left and the proposed AI redesign on the right.">
</p>

The offline slider uses archived examples from the original brochure. The [engineering notes](docs/engineering.md#following-a-redesign-request) trace the Replicate workflow and explain what remained unfinished.

## Run the offline demo

Open [docs/demo/index.html](docs/demo/index.html) in a browser from a local copy of this repository. It runs without installation, network access or API keys.

1. In Lima, set the maximum price to **USD 170,000**. Switch to **PEN** and watch the budget and results update together.
2. Choose a grouped marker twice to cycle through nearby homes.
3. Drag the photo divider, then switch from **Living room** to **Exterior**.

Run the demo’s search tests with Node.js 20 or later.

```sh
node --test docs/demo/search.test.mjs
```
