import { isAxiosError } from "axios";

export function resolveScheduledDispatchSubmitError(error: unknown) {
  if (!isAxiosError(error)) return "Nao foi possivel salvar o disparo.";
  const data = error.response?.data as { error?: string; message?: string } | undefined;
  return data?.error ?? data?.message ?? "Nao foi possivel salvar o disparo.";
}
