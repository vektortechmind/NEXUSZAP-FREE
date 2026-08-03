import {
  INTEGRATION_DISPATCH_STATUS,
  type IntegrationDispatchStatus,
} from "./integrationDispatchLog.store";

export type IntegrationProviderSendErrorSummary = {
  providerSendErrorCode: string | null;
  providerSendErrorType: string | null;
  providerSendErrorMessage: string | null;
};

export class IntegrationDispatchRuntimeError extends Error {
  statusCode: number;
  code: string;
  dispatchStatus: IntegrationDispatchStatus;
  dispatchLogId: string | null;

  constructor(message: string, statusCode: number, code: string, dispatchStatus: IntegrationDispatchStatus) {
    super(message);
    this.name = code;
    this.statusCode = statusCode;
    this.code = code;
    this.dispatchStatus = dispatchStatus;
    this.dispatchLogId = null;
  }
}

export class IntegrationDispatchInstanceNotFoundError extends IntegrationDispatchRuntimeError {
  constructor(instanceId: string) {
    super(`Instância de disparo não encontrada: ${instanceId}.`, 409, "INTEGRATION_DISPATCH_INSTANCE_NOT_FOUND", INTEGRATION_DISPATCH_STATUS.FAILED_INSTANCE_NOT_FOUND);
  }
}

export class IntegrationDispatchInstanceOfflineError extends IntegrationDispatchRuntimeError {
  constructor(instanceId: string) {
    super(`Instância de disparo indisponível: ${instanceId}.`, 409, "INTEGRATION_DISPATCH_INSTANCE_OFFLINE", INTEGRATION_DISPATCH_STATUS.FAILED_INSTANCE_OFFLINE);
  }
}

export class IntegrationDispatchRecipientMissingError extends IntegrationDispatchRuntimeError {
  constructor(eventSlug: string) {
    super(`Evento ${eventSlug} não possui recipientJid válido para disparo.`, 422, "INTEGRATION_DISPATCH_RECIPIENT_MISSING", INTEGRATION_DISPATCH_STATUS.FAILED_RECIPIENT_MISSING);
  }
}

export class IntegrationDispatchSendFailedError extends IntegrationDispatchRuntimeError {
  providerSendError: IntegrationProviderSendErrorSummary;

  constructor(eventSlug: string, providerSendError: IntegrationProviderSendErrorSummary) {
    super(`Falha ao enviar mensagem do evento ${eventSlug}.`, 409, "INTEGRATION_DISPATCH_SEND_FAILED", INTEGRATION_DISPATCH_STATUS.FAILED_SEND);
    this.providerSendError = providerSendError;
  }
}
