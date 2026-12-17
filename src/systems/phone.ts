import threads from '../content/messages/threads.json';
import { PlayerSaveData } from '../types/game';

export interface PhoneConversation {
  id: string;
  charId: string;
  afterStage: string | null;
  messages: string[];
  replies: Array<{ text: string; answer: string; bond: number }>;
  photoId?: string;
}

const CONVERSATIONS = threads as PhoneConversation[];

/**
 * A contact's visible history: answered conversations plus at most one waiting for a reply,
 * so messages arrive one at a time as stages are cleared.
 */
export function getThread(save: PlayerSaveData, charId: string): PhoneConversation[] {
  if (!save.squadBonds[charId]?.unlocked) return [];
  const visible: PhoneConversation[] = [];
  for (const conv of CONVERSATIONS) {
    if (conv.charId !== charId) continue;
    if (save.phoneReplies?.[conv.id] !== undefined) {
      visible.push(conv);
      continue;
    }
    if (!conv.afterStage || save.stages[conv.afterStage]?.cleared) visible.push(conv);
    break;
  }
  return visible;
}

export function hasUnread(save: PlayerSaveData, charId: string): boolean {
  return getThread(save, charId).some((c) => save.phoneReplies?.[c.id] === undefined);
}
