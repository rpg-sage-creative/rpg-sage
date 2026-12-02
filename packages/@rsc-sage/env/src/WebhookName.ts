const SageDialogWebhookName = "SageDialogWebhookName";

export type SageWebhookType = "dialog";

/** Future proof getter in case we ever change this by type. */
export function getWebhookName(_type: SageWebhookType): string {
	return SageDialogWebhookName;
}