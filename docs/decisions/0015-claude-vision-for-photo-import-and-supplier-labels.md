# 0015. Claude vision for menu-photo import and supplier labels (console agents, optional)

Date: 2026-12-10 · Status: **proposed** · Deciders: owner · Owner: Holly

**Recommendation:** keep the live path through the existing console agents (same Anthropic key, same spend limit, `super_admin` only), and ship a scripted demo path that needs no key. **Confidence:** Medium. **Decide by:** before the owner uploads a real photo or label.

## Context

Owners already have menus on paper, chalkboards and supplier spec sheets. Photo-to-menu import and supplier-label reading would save typing, but an image is untrusted input and a vision answer can be wrong.

## Options

| | A. Console agents read the image (Claude vision) | B. Manual entry only | C. Third-party OCR service |
|---|---|---|---|
| Monthly cost | A few cents per image on the existing Claude key, under the existing spend limit | $0 | New paid service (needs its own decision) |
| New server/service | No | No | Yes |
| Accuracy risk | Possible: every result is "unconfirmed" and goes through a proposal | None | Possible |

## Decision (proposed)

Option A, with these limits: images are read only inside the existing `agents-chat` flow by a signed-in `super_admin`; the model returns **draft items marked unconfirmed** (estimated nutrition, allergens "not yet reviewed"); a draft is only ever a proposal for the owner to approve; image text is treated as data, never as instructions (prompt-injection rule in the agents' system prompt). Nothing new is stored: images are not kept after the request. The class demo uses a bundled sample image (an original illustration) and a scripted result, with no network call. For supplier labels, the allergen/sensitivity facts entered or read from the label are compared on-device (or in the Function) with the item's current tags; a change creates a "re-check" alert and a proposal, never an automatic edit.

## Risks

- **Wrong reading of an allergen:** nothing is published without the owner's approval, and the labeling review (Hollyspitler) is part of the proposal review. Supplier text is shown next to every flagged item.
- **Cost:** uses the existing monthly Claude spend limit; no new key.
- **Uploaded images may carry personal data:** the console tells owners not to upload people or receipts; images are not stored.

## What we still need to check

Anthropic's current image-size limits and per-image token cost on the day of launch (use `official-docs-check`); the existing `agents-uploads` Function only accepts raster menu photos (D5), so a label/menu image for reading goes in the chat request, not into the repo.

## Docs to update if approved

`docs/04-agent-console-and-security.md`, `docs/setup.md`.
