# Little Play 2: selling the "unlock all games" purchase

Version 1.1 of the app is free to download. 5 games stay free; the other 12 open with **one in-app purchase** (a non-consumable, so it is bought once and kept for good). The free web version keeps every game open: only the iPhone/iPad and Android apps lock games.

* **Product id (use the same text in both stores):** `app.littleplay.steam.unlock`
* **Type:** one-time purchase (Apple: *Non-Consumable*; Google Play: *One-time product / in-app product*)
* **Suggested price:** US$3.99 (Apple tier $3.99; set the same on Google Play and let each store convert it for other countries)
* **Free games:** see `free` at the top of `iap.js`

## How it works in the app
* A locked game shows a padlock. Tapping it first asks the grown-ups check (a number written in words), then opens the unlock sheet. A child cannot reach the purchase.
* The unlock sheet shows the local price, **Unlock**, **Restore my purchase** and **Not now**. The parent area has the same two buttons.
* The app remembers the purchase on the device and asks the store again each time it opens, so it works offline and survives reinstalling (use *Restore my purchase*).
* The code is in `iap.js` (plugin: `@capgo/native-purchases`).

## Set-up checklist
**App Store Connect**
1. Business > Agreements: sign the *Paid Apps Agreement*, add bank and tax details.
2. App > Monetization > In-App Purchases > "+" > Non-Consumable. Product ID `app.littleplay.steam.unlock`, reference name "Unlock all games", price, a display name and description, and a review screenshot (the unlock sheet).
3. On the 1.1 version page, add the purchase under *In-App Purchases and Subscriptions*, then submit with the new build.

**Google Play Console**
1. Set up a merchant (payments) profile.
2. App > Monetize > Products > In-app products > Create. Product ID `app.littleplay.steam.unlock`, name "Unlock all games", price, **Activate**.
3. Upload the new bundle (version 1.1.0) to a testing track, add yourself under *License testing*, and test a purchase before releasing.
