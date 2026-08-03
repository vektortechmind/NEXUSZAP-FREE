export function buildWebhookRuntimePayload(input: {
  eventSetting: Pick<{ useDefaultTemplate: boolean; customTemplateBody: string | null }, "useDefaultTemplate" | "customTemplateBody">;
  payload: Record<string, unknown>;
}): Record<string, unknown> {
  if (input.eventSetting.useDefaultTemplate || !input.eventSetting.customTemplateBody) return input.payload;
  return { ...input.payload, message: { body: input.eventSetting.customTemplateBody } };
}
