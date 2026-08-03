import type { ChatMessageStatus, ChatMessageType, MessageDirection } from "@prisma/client";

export type ChatConversation = { id: string; instanceId: string; jid: string; remoteJidAlt: string | null; name: string | null; profilePicUrl: string | null; isGroup: boolean; aiPaused: boolean; aiPausedAt: Date | null; lastMessageAt: Date; unreadCount: number; createdAt: Date; updatedAt: Date };
export type ChatMessage = { id: string; conversationId: string; instanceId: string; jid: string; fromMe: boolean; body: string | null; messageType: ChatMessageType; status: ChatMessageStatus; providerMessageId: string | null; senderJid: string | null; senderName: string | null; mediaUrl: string | null; mediaMimeType: string | null; mediaDurationMs: number | null; reactionEmoji: string | null; editedAt: Date | null; isDeleted: boolean; quotedMessageId: string | null; createdAt: Date };
export type ChatConversationSummary = ChatConversation & { lastMessage: ChatMessage | null };
export type ChatEventRecorder = (input: { instanceId: string; channel: "WHATSAPP"; direction: MessageDirection; usedAi: boolean }) => Promise<unknown>;
