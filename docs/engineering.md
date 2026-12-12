# Engineering Viva Ideal

[Back to the case study](../README.md) · [Offline demo](../README.md#run-the-offline-demo)

A marketplace for international buyers has to keep three things independent. The seller sets the price, the buyer chooses a currency and the interface has its own language. Here is how those decisions shaped the application.

## Keeping the seller’s price intact

The [price step](../src/app/%5Blocale%5D/sell/%5BhomeId%5D/price/Price.tsx#L79-L95) saves the original amount, currency code and a USD equivalent rounded to cents. When the buyer chooses the seller’s currency, the [price component](../src/components/BrokenPrice/index.tsx#L40-L51) displays the original amount. That avoids converting a rounded value back into the original currency.

The [search action](../src/app/%5Blocale%5D/search/actions.ts#L27-L45) divides the buyer’s budget by the local units per dollar and rounds the bounds to whole dollars. That let PostgreSQL use a single price column for all currencies. The [currency configuration](../src/lib/validations.ts#L252-L284) contains 26 currency codes.

**Where the model loses precision.** The listing and budget can use exchange rates from different days. Whole-dollar rounding also affects homes right at the boundary. In a new version I’d store the rate timestamp, refresh comparable prices together and test inclusion at the smallest supported currency unit. The [offline example](demo/search.js) uses fixed rates and compares before rounding so this boundary is easy to explore.

## Keeping the map responsive

The [place search route](../src/app/api/autocomplete/route.ts) asks Amazon Location Service for suggestions with a language and a location bias. The [search screen](../src/components/CombinedSearchPage/index.tsx#L85-L125) then requests two representations of inventory.

- **Map markers.** The server returns [GeoJSON points](../src/app/%5Blocale%5D/search/actions.ts#L217-L296) for active homes that match price, type and feature filters. A [Supercluster index](../src/hooks/use-supercluster.ts#L10-L43) in the browser groups those points for the current zoom and a padded viewport.
- **Listing cards.** The [map handler](../src/components/CombinedSearchPage/MainMap/index.tsx#L83-L107) debounces movement and skips unchanged bounds. The server also applies room filters and restricts the query to the visible area. The client pages through the results in groups of 12.

A viewport can cross the date line. A box running from 170°E to 170°W spans 20°. A conventional interval would exclude the entire area. The [longitude filter](../src/app/%5Blocale%5D/search/actions.ts#L106-L143) combines two ranges with `OR`. The [demo tests](demo/search.test.mjs) cover both sides and the boundary itself.

**What I’d change at higher volume.** The browser can reuse its index while panning, but receives points outside the current viewport. I’d measure payload size and time to first marker, then compare the current design against fetching tiles by zoom level. I’d also move room filters into the shared criteria so the map and cards always count the same inventory.

## Separating interface language from listing content

The [server](../src/locales/server.ts) and [client](../src/locales/client.ts) load matching dictionaries for 16 languages. The [root layout](../src/app/%5Blocale%5D/layout.tsx#L45-L53) derives reading direction from the locale.

Listing copy changes as sellers edit their homes. The [listing view](../src/context/HomeContext.tsx#L335-L388) can translate individual fields or request the title, municipality and description together. The [batch route](../src/app/api/translate/route.ts#L15-L68) exchanges a Vercel OIDC token through Google Workload Identity Federation to call Cloud Translation. It assumes English source text. Passing the listing’s actual language would improve results for Spanish and Portuguese listings.

## Making a contact unlock repeatable

A buyer opens a seller’s details on a phone and returns to the same listing on a laptop. Opening it again should cost zero credits.

1. The [contact handler](../src/app/api/contactData/route.ts#L19-L71) looks up the buyer and property together. A prior unlock returns the contact details immediately.
2. For a first unlock on a metered plan, Prisma commits the debit and the unlock record in one transaction.
3. A [composite unique constraint](../prisma/schema.prisma#L130-L141) lets only one transaction insert that pair. If two requests race, a duplicate insert rolls back its debit. The remaining improvement is to catch that conflict and return the existing unlock to the second caller.

Billing has its own retry problem. The [Stripe handler](../src/app/api/webhooks/checkout/route.ts) verifies the webhook signature, uses the subscription interval and plan to allocate credits on payment, and handles plan changes and cancellations. For a relaunch I’d record the paid invoice ID alongside the credit grant so a redelivered event could not grant the same credits twice.

## Following a redesign request

The [photo uploader](../src/app/%5Blocale%5D/sell/%5BhomeId%5D/photos/Photos.tsx#L279-L340) targets a 1 MB WebP file in a browser worker. The [server action](../src/app/%5Blocale%5D/sell/sell-actions.ts#L47-L115) checks listing ownership and the seller’s photo allowance before sending each file to S3.

The redesign prototype pairs a listing photo with a style. The [prediction route](../src/app/api/predictions/route.ts) builds a Replicate request with start and completion callbacks. The [callback handler](../src/app/api/webhooks/ai/route.ts) groups predictions by user and prediction ID in Vercel KV, refreshing a one-hour expiry on the user’s history. The [comparison view](../src/components/InteriorAI/Content/index.tsx#L584-L600) puts the original and proposed designs on the same slider.

**Prototype status.** The archived plan check rejects valid subscriptions. The client and route also disagree on request fields and the success status. Those contracts need to be reconciled before running live inference. The demo uses two image pairs from Viva Ideal’s original brochure and never sends a photo to a service.
