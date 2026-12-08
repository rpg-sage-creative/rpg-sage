import { deserialize, deserializeObject } from "./deserialize.js";
import { serialize, serializeKey } from "./serialize.js";

/** Test-only seam for the ddb serializer; never call in production code. */
export const testing = { serialize, deserialize, deserializeObject, serializeKey };