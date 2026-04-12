import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock global fetch
const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

describe("PRD Enhancer", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  function mockAnthropicResponse(text: string) {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        content: [{ type: "text", text }],
      }),
    });
  }

  function mockAnthropicError(status: number) {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status,
    });
  }

  it("enhances a raw description via the Anthropic API", async () => {
    const enhanced = "## Objective\nAdd a login page\n\n## Requirements\n- Email/password form\n- Validation";
    mockAnthropicResponse(enhanced);

    const { enhancePRD } = await import("@/lib/prd-enhancer");
    const result = await enhancePRD({
      description: "add a login page",
      anthropicApiKey: "sk-test-key",
    });

    expect(result).toBe(enhanced);
    expect(mockFetch).toHaveBeenCalledOnce();

    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    expect(options.method).toBe("POST");
    expect(options.headers["x-api-key"]).toBe("sk-test-key");

    const body = JSON.parse(options.body);
    expect(body.model).toBe("claude-haiku-4-5-20251001");
    expect(body.messages[0].content).toContain("add a login page");
  });

  it("uses custom baseUrl when provided", async () => {
    mockAnthropicResponse("enhanced text");

    const { enhancePRD } = await import("@/lib/prd-enhancer");
    await enhancePRD({
      description: "some task",
      anthropicApiKey: "sk-test-key",
      baseUrl: "https://my-proxy.example.com",
    });

    const [url] = mockFetch.mock.calls[0];
    expect(url).toBe("https://my-proxy.example.com/v1/messages");
  });

  it("strips trailing slash from baseUrl", async () => {
    mockAnthropicResponse("enhanced text");

    const { enhancePRD } = await import("@/lib/prd-enhancer");
    await enhancePRD({
      description: "some task",
      anthropicApiKey: "sk-test-key",
      baseUrl: "https://my-proxy.example.com/",
    });

    const [url] = mockFetch.mock.calls[0];
    expect(url).toBe("https://my-proxy.example.com/v1/messages");
  });

  it("includes retry context in the prompt when provided", async () => {
    mockAnthropicResponse("enhanced with retry context");

    const { enhancePRD } = await import("@/lib/prd-enhancer");
    await enhancePRD({
      description: "fix the build",
      anthropicApiKey: "sk-test-key",
      retryContext: {
        attempt: 2,
        previousError: "TypeScript compilation failed",
      },
    });

    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(body.messages[0].content).toContain("retry attempt 2");
    expect(body.messages[0].content).toContain("TypeScript compilation failed");
  });

  it("falls back to original description on API error", async () => {
    mockAnthropicError(500);

    const { enhancePRD } = await import("@/lib/prd-enhancer");
    const result = await enhancePRD({
      description: "original description",
      anthropicApiKey: "sk-test-key",
    });

    expect(result).toBe("original description");
  });

  it("falls back to original description on network error", async () => {
    mockFetch.mockRejectedValueOnce(new Error("Network error"));

    const { enhancePRD } = await import("@/lib/prd-enhancer");
    const result = await enhancePRD({
      description: "original description",
      anthropicApiKey: "sk-test-key",
    });

    expect(result).toBe("original description");
  });

  it("falls back to original description when response has empty text", async () => {
    mockAnthropicResponse("   ");

    const { enhancePRD } = await import("@/lib/prd-enhancer");
    const result = await enhancePRD({
      description: "original description",
      anthropicApiKey: "sk-test-key",
    });

    expect(result).toBe("original description");
  });
});
