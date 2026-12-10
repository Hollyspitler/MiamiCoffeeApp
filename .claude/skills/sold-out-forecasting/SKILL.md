---
name: sold-out-forecasting
description: "Sold-out forecasting. Use when predicting which items are likely to sell out (from the history of "sold out today" flags in Netlify Blobs and the day of week): produce suggestions for the owner (prep more, or mark sold out early), never toggle availability automatically."
---

# Sold-out forecasting

- Input: the daily `availability` records (shop day → `{ itemId: { soldOut, at } }`) already written by `/api/availability` (`netlify-blobs-availability`). Today only the current day is kept; keeping history needs a small change (store key per day) reviewed by Vera and Dario.
- Method (v1, transparent): for each item and weekday, the share of past same-weekdays it sold out, and the median time. Flag ≥ 50% with ≥ 4 observations.
- Output: a short list for the owner ("Guava pastelito sold out on 3 of the last 4 Saturdays, by 11:40 a.m."). **Suggestions only.** Marking an item sold out stays a `super_admin` action.
- No customer data is used. Cost: one Blobs read per day per run.
