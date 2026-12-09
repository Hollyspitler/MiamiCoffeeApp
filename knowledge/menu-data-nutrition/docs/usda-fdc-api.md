# USDA FoodData Central (FDC) API

Sources (checked 2026-12-09):
- API guide: https://fdc.nal.usda.gov/api-guide
- API spec (OpenAPI): https://fdc.nal.usda.gov/api-spec/fdc_api.html
- Data licence and citation: https://fdc.nal.usda.gov/api-guide (section "Licensing") and https://fdc.nal.usda.gov/

## Endpoints we use

| Call | What it returns |
|---|---|
| `GET https://api.nal.usda.gov/fdc/v1/food/{fdcId}?api_key=…` | One food with its `foodNutrients` |
| `GET https://api.nal.usda.gov/fdc/v1/foods?fdcIds=1,2&api_key=…` | Several foods (also `POST /foods` with a JSON body) |
| `GET https://api.nal.usda.gov/fdc/v1/foods/search?query=…&dataType=…&api_key=…` | Search results; used by staff to find an `fdcId`, not at request time |

- Every request needs an **`api_key`** from api.data.gov (free signup linked from the guide).
- `DEMO_KEY` is for exploring only: **30 requests per IP per hour, 50 per day**.
- A real key allows **1,000 requests per hour per IP**. Going over returns **HTTP 429** and blocks the key for **1 hour**.
- The guide says keys found posted publicly are **deactivated**. Our repo is public: the key lives only in the Netlify env var `USDA_FDC_API_KEY`, read only in the `nutrition-estimate` Function.

## Nutrient ids

| Id | Nutrient | Unit |
|---|---|---|
| 1008 | Energy | kcal |
| 1003 | Protein | g |
| 1004 | Total lipid (fat) | g |
| 1005 | Carbohydrate, by difference | g |
| 2000 | Sugars, total including NLEA | g |
| 1057 | Caffeine | mg |
| 1093 | Sodium, Na | mg |

SR Legacy and Foundation foods give amounts **per 100 g** in `foodNutrients[].amount` with `nutrient.id`. Some search results use the flatter `nutrientId` / `value` shape. Handle both.

## Reference foods for drinks (SR Legacy)

- 171890 Beverages, coffee, brewed, prepared with tap water
- 171265 Milk, whole, 3.25% milkfat
- 169655 Sugars, granulated

FDC's brewed-coffee caffeine (about 40 mg/100 g) understates espresso and cold-brew concentrate. Use the roaster's figure for caffeine.

## Licence

FDC data is in the public domain (**CC0 1.0**). USDA asks for credit: "U.S. Department of Agriculture, Agricultural Research Service. FoodData Central." Show the credit on the Info tab.

## How we use it

1. Staff (or Rafa) pick `fdcId`s and grams for a recipe.
2. `nutrition-estimate` fetches each `fdcId` once and caches it in the Blobs store `fdc` (key = `fdcId`). Recipes reuse cached foods, so we stay far below 1,000/hour.
3. The Function returns a **proposal** (`set_nutrition` operation) with `nutritionSource: { status: "estimated", method: "usda-fdc", fdcIds, estimatedAt }`. It never writes `menu.json` directly.
