import { createContext, useContext, type ReactNode } from 'react';
import { usePrepTrackChat } from '@/hooks/usePrepTrackChat';

type ChatState = ReturnType<typeof usePrepTrackChat> & { signedIn: boolean };
const ChatContext = createContext<ChatState | null>(null);

/** One in-memory transcript per authenticated user, shared by both chat surfaces. */
export function PrepTrackChatProvider({ firebaseUid, children }: {
  firebaseUid?: string;
  children: ReactNode;
}) {
  const chat = usePrepTrackChat(firebaseUid);
  return <ChatContext.Provider value={{ ...chat, signedIn: Boolean(firebaseUid) }}>{children}</ChatContext.Provider>;
}

export function useSharedPrepTrackChat() {
  const chat = useContext(ChatContext);
  if (!chat) throw new Error('PrepTrack chat requires its provider.');
  return chat;
}
