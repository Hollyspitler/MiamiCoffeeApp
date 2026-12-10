// One validator for the build, proposals and Approve: JSON Schema 2020-12 (Ajv) plus the rules a
// schema can't express (menu-rules.mjs).
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { makeValidateMenu } from "./menu-rules.mjs";
import schema from "../../../data/menu.schema.json" with { type: "json" };

const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false }); // required inside if/then is valid 2020-12
addFormats(ajv);
const validateSchema = ajv.compile(schema);

export { semanticCheck, contradictions } from "./menu-rules.mjs";
export const validateMenu = makeValidateMenu(validateSchema);
