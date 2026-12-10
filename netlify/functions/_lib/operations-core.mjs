// The pure part of propose_menu_change: apply operations to a menu. No Ajv, no network, no Node-only APIs, so the
// same code runs in the Functions and in the browser (the Live demo page applies its operations with this).
import { shopDay } from "../../../public/js/menu-core.js";

export const OPS = ["add_item", "update_item", "remove_item", "set_price", "set_nutrition", "add_modifier_option", "update_modifier_option", "add_image"];
export const IMAGE_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" };
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

export function bumpVersion(menuVersion, now = new Date()) {
  const today = shopDay(now);
  const [d, n] = String(menuVersion).split(".");
  return d === today ? `${today}.${Number(n || 0) + 1}` : `${today}.1`;
}

// getUpload(uploadId) → { type, bytes, sha256, width, height } | null
export async function applyOperations(base, operations, { getUpload = async () => null, now = new Date() } = {}) {
  const m = structuredClone(base);
  const images = [];
  const item = (itemId) => m.items.find((i) => i.id === itemId);
  const fail = (i, msg) => ({ error: `operation ${i + 1}: ${msg}` });
  for (const [i, op] of operations.entries()) {
    switch (op.op) {
      case "add_item":
        if (!op.item?.id) return fail(i, "add_item needs a complete item");
        if (item(op.item.id)) return fail(i, `item "${op.item.id}" already exists; use update_item`);
        m.items.push(structuredClone(op.item));
        break;
      case "update_item": {
        const it = item(op.itemId);
        if (!it) return fail(i, `unknown item "${op.itemId}"`);
        if (!op.changes || typeof op.changes !== "object") return fail(i, "update_item needs changes");
        for (const [k, v] of Object.entries(op.changes)) {
          if (k === "id") return fail(i, "an item's id can't change; remove it and add a new one");
          if (v === null) delete it[k]; else it[k] = structuredClone(v);
        }
        break;
      }
      case "remove_item": {
        const at = m.items.findIndex((x) => x.id === op.itemId);
        if (at < 0) return fail(i, `unknown item "${op.itemId}"`);
        m.items.splice(at, 1);
        break;
      }
      case "set_price": {
        const s = item(op.itemId)?.sizes.find((x) => x.id === op.sizeId);
        if (!s) return fail(i, `unknown item/size "${op.itemId}/${op.sizeId}"`);
        s.price = op.price;
        break;
      }
      case "set_nutrition": {
        const it = item(op.itemId);
        if (!it) return fail(i, `unknown item "${op.itemId}"`);
        for (const v of op.sizes ?? []) {
          const s = it.sizes.find((x) => x.id === v.sizeId);
          if (!s) return fail(i, `unknown size "${v.sizeId}" on ${op.itemId}`);
          for (const k of ["calories", "caffeineMg", "sugarG", "nutrition"]) if (v[k] !== undefined) s[k] = v[k];
        }
        if (!op.nutritionSource) return fail(i, "set_nutrition needs nutritionSource (estimated or confirmed)");
        it.nutritionSource = structuredClone(op.nutritionSource);
        break;
      }
      case "add_modifier_option": {
        const g = m.modifierGroups.find((x) => x.id === op.groupId);
        if (!g) return fail(i, `unknown modifier group "${op.groupId}"`);
        if (!op.option?.id) return fail(i, "add_modifier_option needs an option");
        if (g.options.some((o) => o.id === op.option.id)) return fail(i, `option "${op.option.id}" already exists in ${g.id}`);
        g.options.push(structuredClone(op.option));
        break;
      }
      case "update_modifier_option": {
        const g = m.modifierGroups.find((x) => x.id === op.groupId);
        const o = g?.options.find((x) => x.id === op.optionId);
        if (!o) return fail(i, `unknown option "${op.groupId}/${op.optionId}"`);
        if (!op.changes || typeof op.changes !== "object") return fail(i, "update_modifier_option needs changes");
        for (const [k, v] of Object.entries(op.changes)) {
          if (k === "id") return fail(i, "an option's id can't change");
          if (v === null) delete o[k]; else o[k] = structuredClone(v);
        }
        break;
      }
      case "add_image": {
        const it = item(op.itemId);
        if (!it) return fail(i, `unknown item "${op.itemId}"`);
        const up = await getUpload(op.uploadId);
        if (!up) return fail(i, "that photo upload wasn't found or has expired; ask staff to upload it again");
        const ext = IMAGE_TYPES[up.type];
        if (!ext) return fail(i, "photos must be JPEG, PNG, WebP or AVIF");
        if (up.bytes > MAX_IMAGE_BYTES) return fail(i, "photos must be 2 MB or smaller");
        const path = `public/images/menu/${it.id}.${ext}`;
        it.photo = { src: path.replace(/^public/, ""), width: up.width ?? 1200, height: up.height ?? 1200, alt: op.alt };
        images.push({ path, uploadId: op.uploadId, sha256: up.sha256, bytes: up.bytes, type: up.type });
        break;
      }
      default:
        return fail(i, `unknown operation "${op.op}"`);
    }
  }
  m.menuVersion = bumpVersion(base.menuVersion, now);
  m.updated = shopDay(now);
  return { menu: m, images };
}
