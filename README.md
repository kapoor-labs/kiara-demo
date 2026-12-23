# kiara-demo

Live demo for [kiara-ts](https://www.npmjs.com/package/@kapoorlabs/kiara-ts). 10k generated products, filter by any mix of fields, typo correction and type-ahead. Everything runs in the browser.

The live search uses best-match keywords across product names, categories, brands, colors, tags and SKUs. The demo starts with `wireles keybord nordline whte refurbishd` to find refurbished white Nordline wireless keyboards despite spelling mistakes across fields, or you can combine keywords with the existing filters. Type-ahead includes these fields too; name stemming and typo correction are preserved.

The [data visualizer](https://kapoor-labs.github.io/kiara-demo/#visualize) opens a top-down canvas of actual prepared Kiara trie paths for the product cards currently displayed, with a labeled horizontal level for each schema field. Search and filters update it; at most 12 displayed cards are visualized, not every matching product. Drag or scroll to pan, use the zoom controls, and select a node on the canvas or in the node selector to inspect it. This lightweight demo view is separate from the standalone Kiara visualizer.

Libraries:
- TypeScript: https://github.com/kapoorlabs/kiara-ts
- Java: https://github.com/kapoorlabs/kiara
- Paper: https://jac.ut.ac.ir/article_76227.html

## Dev

Node 22.12+ or 24+

```
npm ci
npm run dev
```

## Build

```
npm run build
npm run preview
```

Output goes to `dist`. Paths are relative so it works under /kiara-demo/ or on a custom domain.

## Files

- `index.html` - markup
- `src/main.js` - playground, charts, quiz, effects
- `src/catalog.js` - fake product data (seeded, same every load)
- `src/visualizer.js` - browser canvas for the prepared store's displayed-product paths
- `src/style.css` - styles

## Deploy

GitHub Pages serves the repository root without a build: `index.html` loads the checked-in Kiara browser bundle locally. When updating the Kiara dependency, run `npm ci` and `npm run vendor:kiara`, then commit the regenerated bundle. Settings > Pages > main / root.

`og.png` is the preview image for links shared on Reddit, LinkedIn, Discord etc.

Videos from Mixkit, photos from Unsplash.
