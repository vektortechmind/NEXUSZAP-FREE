const CAKTO_API_BASE_URL = "https://api.cakto.com.br";
const CAKTO_RESEND_ACCESS_PATH_PREFIX = "/public_api/orders/";
const CAKTO_RESEND_ACCESS_PATH_SUFFIX = "/resend_access/";

export type CaktoResendAccessStatus = "success" | "order_not_paid" | "unauthenticated" | "not_found";

export type CaktoResendAccessResult = {
  status: CaktoResendAccessStatus;
  statusCode: 200 | 400 | 401 | 404;
  detail: string | null;
};

export class CaktoResendAccessContractError extends Error {
  statusCode: number;
  code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = code;
    this.code = code;
    this.statusCode = statusCode;
  }
}

function normalizeOrderId(value: string): string {
  const normalized = value.trim();
  if (!normalized) {
    throw new CaktoResendAccessContractError(400, "CAKTO_ORDER_ID_REQUIRED", "ID do pedido Cakto é obrigatório.");
  }
  return normalized;
}

function normalizeBearerToken(value: string): string {
  const normalized = value.trim();
  if (!normalized) {
    throw new CaktoResendAccessContractError(401, "CAKTO_BEARER_TOKEN_REQUIRED", "Bearer token Cakto é obrigatório.");
  }
  return normalized;
}

function buildCaktoResendAccessUrl(orderId: string): string {
  return new URL(`${CAKTO_RESEND_ACCESS_PATH_PREFIX}${encodeURIComponent(orderId)}${CAKTO_RESEND_ACCESS_PATH_SUFFIX}`, CAKTO_API_BASE_URL).toString();
}

async function parseDetail(response: Response): Promise<string | null> {
  try {
    const body = await response.json() as { detail?: unknown };
    return typeof body.detail === "string" ? body.detail : null;
  } catch {
    return null;
  }
}

export async function resendCaktoOrderAccess(input: {
  orderId: string;
  accessToken: string;
  fetchImpl?: typeof fetch;
}): Promise<CaktoResendAccessResult> {
  const orderId = normalizeOrderId(input.orderId);
  const accessToken = normalizeBearerToken(input.accessToken);
  const fetchImpl = input.fetchImpl ?? fetch;

  const response = await fetchImpl(buildCaktoResendAccessUrl(orderId), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  const detail = await parseDetail(response);

  if (response.status === 200) {
    return { status: "success", statusCode: 200, detail };
  }
  if (response.status === 400) {
    return { status: "order_not_paid", statusCode: 400, detail };
  }
  if (response.status === 401) {
    return { status: "unauthenticated", statusCode: 401, detail };
  }
  if (response.status === 404) {
    return { status: "not_found", statusCode: 404, detail };
  }

  throw new CaktoResendAccessContractError(response.status, "CAKTO_RESEND_ACCESS_UNDOCUMENTED_STATUS", `Cakto retornou status não documentado: ${response.status}.`);
}

export const caktoResendAccessContract = {
  baseUrl: CAKTO_API_BASE_URL,
  method: "POST",
  pathTemplate: `${CAKTO_RESEND_ACCESS_PATH_PREFIX}{id}${CAKTO_RESEND_ACCESS_PATH_SUFFIX}`,
  requiredScope: "write orders",
  authHeader: "Authorization: Bearer {access_token}",
} as const;
