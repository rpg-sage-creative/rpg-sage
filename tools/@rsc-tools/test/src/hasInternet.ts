import { lookup } from "node:dns/promises";

const CHECK_TIMEOUT_MS = 3000;

export async function hasInternet(): Promise<boolean> {
	let timer: ReturnType<typeof setTimeout> | undefined;
	try {
		await Promise.race([
			lookup("code.rpgsage.app"),
			new Promise<never>((_, reject) => {
				timer = setTimeout(() => reject(new Error("internet check timed out")), CHECK_TIMEOUT_MS);
			}),
		]);
		return true;
	} catch {
		return false;
	} finally {
		clearTimeout(timer);
	}
}