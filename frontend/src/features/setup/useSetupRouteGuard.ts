import { useEffect, useState } from "react";
import { isAxiosError } from "axios";
import { useNavigate } from "react-router-dom";
import { api } from "../../lib/axios";

type SetupStatusResponse = {
  adminSetupRequired: boolean;
  setupTokenRequired: boolean;
  setupCompleted?: boolean;
  setupOpen?: boolean;
};

type SetupRouteGuardState = {
  checking: boolean;
  error: string;
};

type SetupRouteGuardSnapshot = {
  error: string;
};

/** Sem token na URL: a API nao valida palpite de token, so devolve o estado do setup. */
const SETUP_STATUS_URL = "/setup/status";

function isSetupStillOpen(status: SetupStatusResponse): boolean {
  if (typeof status.setupOpen === "boolean") {
    return status.setupOpen;
  }

  return Boolean(status.setupTokenRequired && status.adminSetupRequired && !status.setupCompleted);
}

function setupStatusError(error: unknown): string {
  if (!isAxiosError(error)) return "Nao foi possivel verificar o status da instalacao.";
  if (!error.response) return "A API nao respondeu ao verificar o status da instalacao.";
  return (error.response.data as { error?: string } | undefined)?.error ?? "Nao foi possivel verificar o status da instalacao.";
}

export function useSetupRouteGuard(): SetupRouteGuardState {
  const navigate = useNavigate();
  const [snapshot, setSnapshot] = useState<SetupRouteGuardSnapshot | null>(null);

  useEffect(() => {
    let active = true;

    const verifySetup = async () => {
      try {
        const response = await api.get<SetupStatusResponse>(SETUP_STATUS_URL);
        if (!active) return;

        if (!isSetupStillOpen(response.data)) {
          navigate("/login", { replace: true });
          return;
        }

        setSnapshot({ error: "" });
      } catch (error) {
        if (!active) return;
        setSnapshot({ error: setupStatusError(error) });
      }
    };

    void verifySetup();

    return () => {
      active = false;
    };
  }, [navigate]);

  return {
    checking: snapshot === null,
    error: snapshot?.error ?? "",
  };
}
