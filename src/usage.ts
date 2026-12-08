// Records tokens and time for every call to the model.
// model.ts adds one entry per call; eval.ts reads them.
// This lets us measure cost and speed without changing gradeAnswer.

export type CallUsage = {
    inputTokens: number; // tokens we sent (the prompt)
    outputTokens: number; // tokens the model wrote (reply + any hidden "thinking")
    reasoningTokens: number; // the hidden "thinking" part of outputTokens
    ms: number; // how long the call took
  };
  
  export const usageLog: CallUsage[] = [];