import { WAMessageStatus, type WAMessage } from "@whiskeysockets/baileys";
import type { ChatMessageStatus } from "@prisma/client";
import type { ChatConversation, ChatConversationSummary, ChatMessage } from "./chat.service";

export function buildChatConversationSummary(conversation: ChatConversation, message: ChatMessage): ChatConversationSummary {
  return { ...conversation, lastMessage: message };
}

export function chatStatusFromBaileysStatus(status: unknown): ChatMessageStatus | null {
  if (status === WAMessageStatus.ERROR) return "FAILED";
  if (status === WAMessageStatus.PENDING || status === WAMessageStatus.SERVER_ACK) return "SENT";
  if (status === WAMessageStatus.DELIVERY_ACK) return "DELIVERED";
  if (status === WAMessageStatus.READ || status === WAMessageStatus.PLAYED) return "READ";
  return null;
}

function messagePreviewBody(message: ChatMessage) {
  if (message.isDeleted) return "Mensagem apagada";
  if (message.body?.trim()) return message.body;
  if (message.messageType === "IMAGE") return "[Imagem]";
  if (message.messageType === "VIDEO") return "[Video]";
  if (message.messageType === "AUDIO") return "[Audio]";
  if (message.messageType === "DOCUMENT") return "[Documento]";
  return "Mensagem";
}

export function buildQuotedChatWAMessage(message: ChatMessage): WAMessage {
  return {
    key: { id: message.providerMessageId ?? undefined, remoteJid: message.jid, fromMe: message.fromMe },
    message: { conversation: messagePreviewBody(message) },
    messageTimestamp: Math.floor(message.createdAt.getTime() / 1000),
  } as WAMessage;
}
