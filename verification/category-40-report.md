# 40ta notun draft: live category audit

Tarikh: 10 December 2026. Method: 40ta unique title-based draft, protita alada kore website UI diye create ar save. Prothom 8ta title researched product name theke; baki controlled product-title, single-word ar awkward-input test. Ei run Amazon image/description import ba AutoDS comparison noy.

## Folafol

- 40/40 notun draft save hoyeche. Prothom run-e 40/40 eBay response eshechhilo.
- 34/40 recommendation stated product-er shathe reasonable chhilo. Eta independent ground-truth accuracy benchmark noy.
- 6ta case-e missing context ba wrong branch chhilo: #17, #35, #37, #38, #39, #40. Eguloke accuracy pass bola hoyni.
- 8/8 clear single-word case (#25–32) guard update-er poreo live reopen kore relevant category, full path ar New condition verify kora hoyeche.
- 27ta automated test pass. Kono eBay listing publish kora hoyni.

## Fix ar live retest

- Full category path abar visible; normal flow-te suggestion list khulte hoy na.
- New product-er unrelated Moisturizers recommendation clear kore save kora hoyeche. Server Check listing category chara block koreche.
- Car wiper-er Heavy Equipment recommendation clear kore save kora hoyeche. Motors integration ei task-e add kora hoyni; eBay Motors category support ekhono limitation.
- Case, Mouse, Ring ar unspecified-department gloves-e review message ashe. Server validation-e Case review chara pass koreni. Confirmation title ar category-r shathe bound; title/category bodlale purono confirmation cholbe na.
- #39 title Hard Eyeglasses Case Protective Storage korle Health & Beauty / Vision Care / Eyeglass Cases & Storage automatic esheche; corrected draft save hoyeche.
- Druto Whisk theke Binoculars korle shesh title-er category esheche.
- Additional negative input zxqvplmnzzqq age CCG Individual Cards ferot diyechhilo. Unusable letter-only input guard jog kora hoyeche.
- Transient read error-e ekbar retry; superseded request-er error ignore; no-result/error-e purono category preserve kore publish kora hoy na. Ei failure branch-gulo automated tests-e covered.
- Supplier title thakle vague title-er jonno source context use kora hoy; arbitrary product information invent kora hoy na.

## Shimar kotha

Ei checks known failure patterns handle kore, universal semantic classifier noy. Shob single word ba future title-e 100% correct category guarantee kora jay na. [eBay documentation](https://www.edp.ebay.com/develop/api/buy/taxonomy_api/category_tree/getCategorySuggestions) onujayi suggestions relevance order-e ashe ar live inventory-r upor partially depend kore; numeric confidence field public confidence score hisebe use kora jay na.

[eBay Motors-er alada category tree](https://www.developer.ebay.com/api-docs/user-guides/static/trading-user-guide/ebay-motors-categories.html) proyojon. Tai Heavy Equipment diye car part silently publish korar cheye ei mismatch block kora hoyeche.

## Prothom run-er 40ta observation

| No. | Test title | eBay category label | Assessment |
|---|---|---|---|
| 1 | OXO Good Grips Garlic Press | Garlic Presses | reasonable category for stated product |
| 2 | Etekcity Digital Kitchen Scale Stainless Steel | Kitchen Scales | reasonable category for stated product |
| 3 | Bodum Brazil French Press Coffee Maker | French Presses | reasonable category for stated product |
| 4 | LiBa Waterproof PEVA Shower Curtain Liner | Shower Curtains | reasonable category for stated product |
| 5 | OXO Good Grips Glass Salad Spinner | Colanders, Strainers & Sifters | reasonable category for stated product |
| 6 | Logitech C920s Pro HD Webcam | Webcams | reasonable category for stated product |
| 7 | Logitech K380 Bluetooth Keyboard | Keyboards & Keypads | reasonable category for stated product |
| 8 | Fiskars Micro Tip Pruning Snips | Pruning Shears & Snips | reasonable category for stated product |
| 9 | Mens Genuine Leather Belt Black | Belts | reasonable category for stated product |
| 10 | Ceramic Flower Pot with Drainage Hole | Baskets, Pots, Window Boxes & Saucers | reasonable category for stated product |
| 11 | Stainless Steel Insulated Water Bottle 24oz | Canteens, Bottles & Flasks | reasonable category for stated product |
| 12 | Electric Rice Cooker 6 Cup Nonstick | Rice Cookers | reasonable category for stated product |
| 13 | Memory Foam Bed Pillow with Washable Cover | Bed Pillows | reasonable category for stated product |
| 14 | Thermal Blackout Window Curtains Pair | Curtains & Drapes | reasonable category for stated product |
| 15 | Dog Rubber Chew Toy for Aggressive Chewers | Toys | reasonable category for stated product |
| 16 | Aquarium Air Pump with Air Stone | Pumps (Air) | reasonable category for stated product |
| 17 | Car Windshield Wiper Blades Pair 24 and 18 Inch | Windshield Wiper Arms & Blades (Heavy Equipment) | wrong marketplace branch |
| 18 | Bicycle Floor Pump with Pressure Gauge | Pumps | reasonable category for stated product |
| 19 | Acoustic Guitar Capo Quick Release | Capos | reasonable category for stated product |
| 20 | USB C Hub 7 in 1 HDMI Adapter | USB Cables, Hubs & Adapters | reasonable category for stated product |
| 21 | LED Desk Lamp Adjustable Dimmable | Lamps | reasonable category for stated product |
| 22 | Digital Alarm Clock with Large Display | Alarm Clocks & Clock Radios | reasonable category for stated product |
| 23 | Artist Acrylic Paint Brush Set | Artists Brushes | reasonable category for stated product |
| 24 | Resistance Bands for Exercise Set | Resistance Trainers | reasonable category for stated product |
| 25 | Whisk | Cooking Utensils | reasonable category for stated product |
| 26 | Colander | Colanders, Strainers & Sifters | reasonable category for stated product |
| 27 | Stapler | Staplers | reasonable category for stated product |
| 28 | Binoculars | Binoculars & Monoculars | reasonable category for stated product |
| 29 | Ukulele | Ukuleles | reasonable category for stated product |
| 30 | Easel | Easels | reasonable category for stated product |
| 31 | Hammock | Hammocks | reasonable category for stated product |
| 32 | Doormat | Door Mats & Floor Mats | reasonable category for stated product |
| 33 | Desk holder for pages while reading adjustable metal cookbook stand | Book Stands & Holders | reasonable category for stated product |
| 34 | Little power brick for iPhone USB C 20W wall charger | Chargers & Cradles | reasonable category for stated product |
| 35 | Warm hands knit winter gloves touchscreen | Women's Gloves & Mittens | department not specified |
| 36 | Kitchen thing to open wine bottles corkscrew | Corkscrews & Openers | reasonable category for stated product |
| 37 | Mouse | Mice, Trackballs & Touchpads | ambiguous product type |
| 38 | Ring | Rings | ambiguous product type |
| 39 | Case | Cases, Covers & Skins | ambiguous product type |
| 40 | New product | Moisturizers | no product type, misleading recommendation |

Draft IDs ar original category IDs: category-40-initial-results.json. Test draft tag: category-audit-40-01 theke category-audit-40-40.

## Product-name reference

[OXO garlic press](https://www.oxo.com/garlic-press-oxo.html), [Etekcity scales](https://etekcity.com/collections/kitchen-scales), [Bodum French presses](https://tastefulcoffee.com/french-presses/bodum/), [LiBa shower curtain](https://shopsavvy.com/reviews-tldr/liba-shower-curtain), [OXO salad tools](https://www.oxo.com/shop/kitchenware/tools-gadgets/salad-tools.html), [Logitech keyboard/webcam collection](https://www.logitech.com/en-eu/collections/comfort-mouse-keyboard-headset-webcam-combo.html), [Fiskars pruning snips](https://www.gardeningknowhow.com/garden-how-to/tools/fiskars-solid-snip-pruning-micro-tip-sp13-review).
