import "server-only";

export interface ClientKeys {
  anthropicKey?: string;
  openaiKey?: string;
  falKey?: string;
}

/** Keys typed in the Settings drawer (sent per request) win over .env.local. */
export function resolveKeys(fromClient: ClientKeys | undefined) {
  return {
    anthropic: fromClient?.anthropicKey?.trim() || process.env.ANTHROPIC_API_KEY || "",
    openai: fromClient?.openaiKey?.trim() || process.env.OPENAI_API_KEY || "",
    fal: fromClient?.falKey?.trim() || process.env.FAL_KEY || "",
  };
}

export function envKeyStatus() {
  return {
    anthropic: Boolean(process.env.ANTHROPIC_API_KEY),
    openai: Boolean(process.env.OPENAI_API_KEY),
    fal: Boolean(process.env.FAL_KEY),
  };
}
