import { setDataRoot } from "../getDataRoot.js";
import { setGhostMode } from "../ghostEvent.js";

/** Test-only seam for env injection; mutates module-global state. Never call in production code. */
export const testing: {
	setDataRoot: (dataPath: string) => string;
	setGhostMode: (bool?: boolean) => void;
} = { setDataRoot, setGhostMode };