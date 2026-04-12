interface EnhancePRDOptions {
  description: string;
  anthropicApiKey: string;
  baseUrl?: string;
  retryContext?: {
    attempt: number;
    previousError: string | null;
  };
}

export async function enhancePRD({
  description,
  anthropicApiKey,
  baseUrl,
  retryContext,
}: EnhancePRDOptions): Promise<string> {
  const retrySection = retryContext?.previousError
    ? `\n\nThis is retry attempt ${retryContext.attempt}. The previous attempt failed with:\n${retryContext.previousError}\n\nPlease incorporate this failure context into the enhanced PRD so the agent avoids the same issue.`
    : "";

  const systemPrompt = `You are a PRD (Product Requirements Document) enhancer for a coding AI agent. Your job is to take a rough task description and transform it into a clear, well-structured PRD that will help an AI coding agent succeed.

Rules:
- Preserve the original intent exactly — do not add features or change scope
- Add structure: clear objective, specific requirements, acceptance criteria
- Infer reasonable technical details where obvious (e.g. if they say "add a button", note it should be accessible)
- Call out edge cases the agent should handle
- Keep it concise — the agent works best with focused, clear instructions
- Output ONLY the enhanced PRD text, no meta-commentary`;

  const userPrompt = `Enhance this task description into a well-structured PRD:

${description}${retrySection}`;

  try {
    const apiUrl = baseUrl
      ? `${baseUrl.replace(/\/$/, "")}/v1/messages`
      : "https://api.anthropic.com/v1/messages";

    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": anthropicApiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-haiku-4-5-20251001",
        max_tokens: 1024,
        messages: [
          { role: "user", content: userPrompt },
        ],
        system: systemPrompt,
      }),
    });

    if (!response.ok) {
      throw new Error(`Anthropic API returned ${response.status}`);
    }

    const data = await response.json();
    const text = data?.content?.[0]?.text;

    if (typeof text === "string" && text.trim()) {
      return text.trim();
    }

    return description;
  } catch {
    // Never block execution — fall back to original description
    return description;
  }
}
