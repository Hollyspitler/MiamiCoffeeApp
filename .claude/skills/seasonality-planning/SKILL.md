---
name: seasonality-planning
description: "Plan seasonal menu features and drink-pick tweaks for Miami's peak season (Nov\u2013Apr), summer heat, rainy and hurricane season (Jun\u2013Nov) and big events. Use when updating featured drinks, the drink-pick thresholds, holiday hours or seasonal copy. Carried over from Experts21."
---

# Seasonality planning

Carried over from Experts21, adapted to the app.

| Period | What happens | App focus |
|---|---|---|
| Nov–Apr | Peak season: visitors, mild "cold front" days | Hot picks appear more. Tourist-friendly copy, Visit tab prominent |
| Early Dec | Miami Art Week / Art Basel | Event hours and featured drink |
| Late Mar | Miami Open, Music Week | Late hours if any |
| Early May | F1 Miami Grand Prix | Event hours |
| Jun–Nov | Heat, afternoon storms, hurricane season (Jun 1–Nov 30) | Iced picks dominate. Storm-day hot comfort pick (rule 2). Closure banner via `hours.json` exceptions |
| Sept 15–Oct 15 | Hispanic Heritage Month | Feature Latin specialty drinks |

Event dates change every year. Mark them "to verify" until confirmed.

## Steps

1. List the next 3 months' periods and events.
2. Propose featured items (`menu.json` tags) and any copy changes.
3. Suggest drink-pick threshold tweaks only with evidence (sales or feedback) and hand them to `open-meteo-integration`.
4. Add closures and special hours to `hours.json` exceptions ahead of time. For hurricanes, prepare EN/ES closure text in advance.
