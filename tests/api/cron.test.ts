import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn().mockReturnValue({
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          count: 0,
          error: null,
          order: vi.fn().mockReturnValue({
            limit: vi.fn().mockReturnValue({
              data: [],
              error: null,
            }),
          }),
          not: vi.fn().mockReturnValue({
            not: vi.fn().mockReturnValue({
              data: [],
              error: null,
            }),
          }),
        }),
      }),
    }),
  }),
}));

vi.mock("@/lib/sandbox/agent-runner", () => ({
  startExecution: vi.fn(),
}));

vi.mock("@/lib/sandbox/result-checker", () => ({
  checkExecution: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn().mockResolvedValue({
    getAll: vi.fn().mockReturnValue([]),
    set: vi.fn(),
  }),
}));

describe("Cron - Process Tasks", () => {
  it("returns 401 without cron secret", async () => {
    const { GET } = await import("@/app/api/cron/process-tasks/route");
    const request = new Request("http://localhost/api/cron/process-tasks", {
      headers: {},
    });
    // Cast to NextRequest for the handler
    const response = await GET(request as never);
    expect(response.status).toBe(401);
  });

  it("returns 401 with wrong cron secret", async () => {
    const { GET } = await import("@/app/api/cron/process-tasks/route");
    const request = new Request("http://localhost/api/cron/process-tasks", {
      headers: { authorization: "Bearer wrong-secret" },
    });
    const response = await GET(request as never);
    expect(response.status).toBe(401);
  });
});

describe("Cron - Check Workers", () => {
  it("returns 401 without cron secret", async () => {
    const { GET } = await import("@/app/api/cron/check-workers/route");
    const request = new Request("http://localhost/api/cron/check-workers", {
      headers: {},
    });
    const response = await GET(request as never);
    expect(response.status).toBe(401);
  });
});
