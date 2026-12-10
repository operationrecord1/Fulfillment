# 30ta single-product category test

2026-12-10: 30ta notun Amazon URL AutoDS-e Single Product > Add as Draft diye alada kore test kora hoyeche. Bulk result ei count-e nei.

Amader live website-e oi 30ta product title diye automatic production eBay category selection check kora hoyeche. 30/30 category, condition 1000 ar item specifics load hoyeche. 28/30 leaf category label AutoDS-er shathe mileche. AutoDS category ID compare kora hoyni.

| Product | AutoDS | eBay recommendation |
|---|---|---|
| Hanes performance T-shirt | Activewear Tops | T-Shirts |
| Skechers Skech-air Ventura Sr | Casual Shoes | Athletic Shoes |

Ei result shob future product-er category accuracy guarantee kore na. AutoDS-er internal classification method jana jayni. Amader implementation eBay API-r prothom relevance-ranked category use kore; LLM nei.

Ekta test draft save/reopen kore category, New condition ar item specifics persistence verify kora hoyeche. Kono listing publish kora hoyni. Test draft tag: category-verification-30.

18ta automated test pass koreche. Individual records: category-single-30-autods.json ar category-single-30-live.json.
