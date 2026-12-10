// propose_menu_change operations → a new data/menu.json. Operations (not whole-file rewrites) keep
// diffs small and stop a model from silently dropping items. Nothing here writes anywhere.
import Ajv2020 from "ajv/dist/2020.js";
import { OPS } from "./operations-core.mjs";


const text = { type: "object", properties: { en: { type: "string" }, es: { type: "string" } }, required: ["en", "es"] };
const id = { type: "string", pattern: "^[a-z0-9]+(-[a-z0-9]+)*$", maxLength: 60 };

// The tool's input schema. Item contents are checked against the full menu schema after applying.
export const TOOL_INPUT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["summary", "operations"],
  properties: {
    summary: { type: "string", minLength: 3, maxLength: 200, description: "One line for the commit, e.g. 'add oat milk lavender latte ($5.75, 210 Cal)'" },
    operations: {
      type: "array", minItems: 1, maxItems: 20,
      items: {
        type: "object",
        required: ["op"],
        properties: {
          op: { enum: OPS },
          item: { type: "object", description: "add_item: a complete item object that follows data/menu.schema.json" },
          itemId: id,
          sizeId: id,
          price: { type: "number" },
          changes: { type: "object", description: "update_item: top-level item fields to replace (not id)" },
          sizes: {
            type: "array", description: "set_nutrition: per-size values",
            items: { type: "object", required: ["sizeId"], properties: { sizeId: id, calories: { type: "integer" }, caffeineMg: { type: "integer" }, sugarG: { type: "number" }, nutrition: { type: "object" } } },
          },
          nutritionSource: { type: "object", description: "set_nutrition: { status: estimated|confirmed, method, fdcIds?, estimatedAt?, confirmedBy?, confirmedAt? }" },
          groupId: id,
          optionId: id,
          option: { type: "object", description: "add_modifier_option: a modifier option object" },
          uploadId: { type: "string", pattern: "^[a-f0-9-]{36}$", description: "add_image: id of a photo staff uploaded in this chat" },
          alt: { ...text, description: "add_image: short description of what the photo shows, EN and ES" },
        },
      },
    },
  },
};

const ajv = new Ajv2020({ allErrors: true, strict: false });
const validateInput = ajv.compile(TOOL_INPUT_SCHEMA);

export function checkToolInput(input) {
  if (validateInput(input)) return null;
  return validateInput.errors.map((e) => `${e.instancePath || "/"} ${e.message}`).join("; ");
}

export { OPS, IMAGE_TYPES, MAX_IMAGE_BYTES, bumpVersion, applyOperations } from "./operations-core.mjs";
