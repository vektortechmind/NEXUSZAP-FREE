import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { useAuth } from "../../contexts/AuthContext";
import { api } from "../../lib/axios";
import type { ChatConnectionState, ChatConversation, ChatMessage, ChatPresence, ChatReactionEvent } from "./types";

const CHAT_NAMESPACE = "/chat";
const CHAT_SOCKET_PATH = "/ws/chat";

type ChatSocketCallbacks = {
  onMessageNew?: (message: ChatMessage) => void;
  onMessageSent?: (message: ChatMessage) => void;
  onMessageStatus?: (message: ChatMessage) => void;
  onMessageReaction?: (event: ChatReactionEvent) => void;
  onMessageEdited?: (message: ChatMessage) => void;
  onMessageDeleted?: (message: ChatMessage) => void;
  onConversationUpdate?: (conversation: ChatConversation) => void;
  onPresenceUpdate?: (presence: ChatPresence) => void;
};

function socketOriginFromApiBase() {
  const configuredBase = (import.meta as ImportMeta & { env?: { VITE_API_URL?: string } }).env?.VITE_API_URL;
  if (!configuredBase) return window.location.origin;
  try {
    const url = new URL(configuredBase, window.location.origin);
    if (url.pathname.endsWith("/api")) {
      url.pathname = url.pathname.slice(0, -4) || "/";
    }
    url.search = "";
    url.hash = "";
    return url.toString().replace(/\/$/, "");
  } catch {
    return window.location.origin;
  }
}

export function useChat(callbacks: ChatSocketCallbacks) {
  const { user } = useAuth();
  const socketRef = useRef<Socket | null>(null);
  const callbacksRef = useRef(callbacks);
  const [connectionState, setConnectionState] = useState<ChatConnectionState>("idle");

  useEffect(() => {
    callbacksRef.current = callbacks;
  }, [callbacks]);

  const disconnect = useCallback(() => {
    socketRef.current?.disconnect();
    socketRef.current = null;
    setConnectionState("offline");
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const socket = io(`${socketOriginFromApiBase()}${CHAT_NAMESPACE}`, {
      path: CHAT_SOCKET_PATH,
      autoConnect: false,
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelayMax: 10_000,
    });
    socketRef.current = socket;

    const onConnect = () => setConnectionState("connected");
    const onReconnectAttempt = () => setConnectionState("reconnecting");
    const onConnectError = () => setConnectionState("error");
    const onDisconnect = () => {
      setConnectionState(socket.active ? "reconnecting" : "offline");
    };
    const onMessageNew = (message: ChatMessage) => callbacksRef.current.onMessageNew?.(message);
    const onMessageSent = (message: ChatMessage) => callbacksRef.current.onMessageSent?.(message);
    const onMessageStatus = (message: ChatMessage) => callbacksRef.current.onMessageStatus?.(message);
    const onMessageReaction = (event: ChatReactionEvent) => callbacksRef.current.onMessageReaction?.(event);
    const onMessageEdited = (message: ChatMessage) => callbacksRef.current.onMessageEdited?.(message);
    const onMessageDeleted = (message: ChatMessage) => callbacksRef.current.onMessageDeleted?.(message);
    const onConversationUpdate = (conversation: ChatConversation) => callbacksRef.current.onConversationUpdate?.(conversation);
    const onPresenceUpdate = (presence: ChatPresence) => callbacksRef.current.onPresenceUpdate?.(presence);

    socket.on("connect", onConnect);
    socket.io.on("reconnect_attempt", onReconnectAttempt);
    socket.on("connect_error", onConnectError);
    socket.on("disconnect", onDisconnect);
    socket.on("message:new", onMessageNew);
    socket.on("message:sent", onMessageSent);
    socket.on("message:status", onMessageStatus);
    socket.on("message:reaction", onMessageReaction);
    socket.on("message:edited", onMessageEdited);
    socket.on("message:deleted", onMessageDeleted);
    socket.on("conversation:update", onConversationUpdate);
    socket.on("presence:update", onPresenceUpdate);

    async function connect() {
      const token = await api.get<{ token: string }>("/auth/ws-token")
        .then((res) => res.data.token)
        .catch(() => null);
      if (cancelled || socketRef.current !== socket) return;
      if (token) socket.auth = { token };
      setConnectionState("connecting");
      socket.connect();
    }

    void connect();

    return () => {
      cancelled = true;
      socket.off("connect", onConnect);
      socket.io.off("reconnect_attempt", onReconnectAttempt);
      socket.off("connect_error", onConnectError);
      socket.off("disconnect", onDisconnect);
      socket.off("message:new", onMessageNew);
      socket.off("message:sent", onMessageSent);
      socket.off("message:status", onMessageStatus);
      socket.off("message:reaction", onMessageReaction);
      socket.off("message:edited", onMessageEdited);
      socket.off("message:deleted", onMessageDeleted);
      socket.off("conversation:update", onConversationUpdate);
      socket.off("presence:update", onPresenceUpdate);
      socket.disconnect();
      if (socketRef.current === socket) socketRef.current = null;
    };
  }, [user]);

  return { connectionState, disconnect };
}
