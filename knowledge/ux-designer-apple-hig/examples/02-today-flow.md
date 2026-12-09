# Example 2: the "Today" flow, worked through with HIG rules

Persona (from `customer-segmentation`): **Daniela, 31, Brickell**, walking to work at 7:50 am in June. She has 30 seconds and wants to know: are they open, and what should I get?

## Flow

| Step | Screen state | HIG rule applied |
|---|---|---|
| 1 | Opens the installed app → **Today** tab already selected | Most important content at the top. Tab bar visible |
| 2 | Sees the badge "**Open now · closes 6 pm**" above the pick | Order by importance. Text, not just a green dot (more than colour) |
| 3 | Pick card: "**Iced** · Cuban cold brew" + reason "It feels like 91° in Miami — cold brew it is. Stay hydrated!" + alt "Prefer hot? Try a cortadito" | One primary message. Word + icon for the style |
| 4 | Taps **Get directions** (44 × 44, in the card) → opens Maps | Action is a button in the content, not a tab |
| 5 | Weather API down? Card shows "**Today's pick** · Iced latte", no error | No scary errors. Content stays useful |
| 6 | Offline on the Metrorail? Card shows the last pick with "**as of 7:15 am**" | Honest state, nothing hidden |

## Copy table (EN / ES)

| Key | English | Español | Notes |
|---|---|---|---|
| `tab.today` | Today | Hoy | One word (HIG tab labels) |
| `tab.menu` | Menu | Menú | |
| `tab.visit` | Visit | Visítanos | Longest label, so check that it fits at 320 px |
| `badge.open` | Open now · closes {time} | Abierto · cierra a las {time} | Time from `Intl` in America/New_York |
| `badge.closed` | Closed · opens {day} {time} | Cerrado · abre {day} a las {time} | |
| `pick.reason.heat` | It feels like {f}° in Miami — cold brew it is. Stay hydrated! | Se sienten {f}° en Miami: ¡cold brew! Mantente hidratado. | Native-speaker check |
| `pick.alt.hot` | Prefer hot? Try a {drink} | ¿Lo prefieres caliente? Prueba un {drink} | |
| `pick.fallback` | Today's pick | La recomendación de hoy | No weather claim |
| `offline.asof` | as of {time} | actualizado a las {time} | |
| `install.ios` | Install: tap Share, then Add to Home Screen | Instálala: toca Compartir y luego "Agregar a inicio" | Dismissible, no timer (HIG: avoid time-boxed UI) |

## Acceptance checks for the builder

- Today is fully usable at 200% text size (badge and card stack, nothing clipped).
- Every control ≥ 44 × 44 (run `01-target-size-audit.mjs` on the measured sizes).
- With Reduce Motion, the card appears with a fade only.
- VoiceOver reads: "Open now, closes 6 PM. Today's pick, heading level 2. Iced. Cuban cold brew. It feels like 91 degrees…"
