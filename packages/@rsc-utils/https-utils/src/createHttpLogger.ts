import { ProgressTracker } from "@rsc-utils/progress-utils";
import { getLogger } from "./internal/getLogger.js";

/** @internal */
export function createHttpLogger(label: string, total?: number, interval?: number): ProgressTracker {
	const tracker = new ProgressTracker(label, total, interval);
	tracker.on("status", evData => getLogger().trace(evData.message));
	tracker.on("error", evData => getLogger().error(evData.message));
	return tracker;
}