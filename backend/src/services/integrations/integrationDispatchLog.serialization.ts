import { redactSensitiveText } from "../../utils/redaction";

const SENSITIVE_PAYLOAD_KEY = /^(authorization|x-goog-api-key|api[_-]?key|token|password|database_url)$/i;

/** Keeps dispatch audit payloads bounded and free of known secret values. */
export function serializeIntegrationDispatchPayloadSummary(payloadSummary: unknown): string | null {
  if (payloadSummary === undefined) return null;
  try {
    const serialized = JSON.stringify(payloadSummary, (key, value) => (
      SENSITIVE_PAYLOAD_KEY.test(key) ? "[REDACTED]" : value
    ));
    return redactSensitiveText(serialized, 2000);
  } catch {
    return redactSensitiveText(String(payloadSummary), 2000);
  }
}
