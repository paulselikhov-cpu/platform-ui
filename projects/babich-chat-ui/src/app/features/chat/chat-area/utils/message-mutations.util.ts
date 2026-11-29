import { IChatMessageResponse } from '../../../../models/messages/message.interface';
import { isChatMessage } from '../../../../type-guards/chat-message.guard';

/**
 * Удаляет сообщения из ленты, включая удалённые сервером до получения истории.
 */
export function removeDeletedMessages(
  messages: IChatMessageResponse[],
  ids: Set<number> | number[],
): IChatMessageResponse[] {
  const idSet = ids instanceof Set ? ids : new Set(ids);
  return messages.filter(
    message => !isChatMessage(message) || (!message.isDeleted && !idSet.has(message.id)),
  );
}