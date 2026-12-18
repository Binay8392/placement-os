import type { ChatMessage } from "../chatService.ts";

export type ChatEngine = "local" | "cloud";

type Request = {
  engine: ChatEngine;
  messages: ChatMessage[];
  firebaseUid: string;
  onDelta: (text: string) => void;
  onDone: () => void;
  onError: (error: string, limitReached?: boolean) => void;
};

/** Local conversations do not contact Supabase, consume cloud credits, or fall back automatically. */
export async function chatWithEngine({ engine, ...request }: Request) {
  if (engine === "cloud") {
    const { streamChat } = await import("../chatService.ts");
    return streamChat(request);
  }
  const last = request.messages[request.messages.length - 1];
  if (!last || last.role !== "user") {
    request.onError("Enter a question to start.");
    return;
  }
  try {
    const { studyPlanReply, smallTalkReply } = await import("./studyPlanner.ts");
    const localReply = studyPlanReply(request.messages) ?? smallTalkReply(last.content);
    if (localReply !== null) {
      request.onDelta(localReply);
    } else {
      const { answerQuestion } = await import("./inference.ts");
      request.onDelta(answerQuestion(last.content));
    }
    request.onDone();
  } catch {
    request.onError("The local model could not load. Retry or explicitly select Cloud AI.");
  }
}
