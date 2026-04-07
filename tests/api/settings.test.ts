import { describe, it, expect, vi, beforeEach } from "vitest";

const mockUser = { id: "user-123", email: "test@example.com" };

const mockProfile = {
  id: "user-123",
  anthropic_api_key: null,
  github_api_key: null,
  github_repo_url: null,
  created_at: "2024-01-01T00:00:00Z",
  updated_at: "2024-01-01T00:00:00Z",
};

const mockSupabase = {
  auth: {
    getUser: vi.fn().mockResolvedValue({ data: { user: mockUser } }),
  },
  from: vi.fn(() => ({
    select: vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        single: vi.fn().mockReturnValue({
          data: mockProfile,
          error: null,
        }),
      }),
    }),
    update: vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({ error: null }),
    }),
  })),
};

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn().mockResolvedValue(mockSupabase),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn().mockResolvedValue({
    getAll: vi.fn().mockReturnValue([]),
    set: vi.fn(),
  }),
}));

vi.mock("@/lib/crypto", () => ({
  encrypt: vi.fn((val: string) => `encrypted:${val}`),
  decrypt: vi.fn((val: string) => val.replace("encrypted:", "")),
}));

describe("Settings API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: mockUser },
    });
  });

  describe("GET /api/settings", () => {
    it("returns 401 when not authenticated", async () => {
      mockSupabase.auth.getUser.mockResolvedValueOnce({
        data: { user: null },
      });

      const { GET } = await import("@/app/api/settings/route");
      const response = await GET();
      expect(response.status).toBe(401);
    });

    it("returns masked profile for authenticated user", async () => {
      const { GET } = await import("@/app/api/settings/route");
      const response = await GET();
      expect(response.status).toBe(200);

      const data = await response.json();
      expect(data).toHaveProperty("has_anthropic_api_key");
      expect(data).toHaveProperty("has_github_api_key");
      expect(data).toHaveProperty("github_repo_url");
      // Should not expose raw keys
      expect(data).not.toHaveProperty("anthropic_api_key");
      expect(data).not.toHaveProperty("github_api_key");
    });
  });

  describe("PUT /api/settings", () => {
    it("returns 401 when not authenticated", async () => {
      mockSupabase.auth.getUser.mockResolvedValueOnce({
        data: { user: null },
      });

      const { PUT } = await import("@/app/api/settings/route");
      const request = new Request("http://localhost/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ github_repo_url: "git@github.com:org/repo.git" }),
      });
      const response = await PUT(request);
      expect(response.status).toBe(401);
    });

    it("validates github repo URL format", async () => {
      const { PUT } = await import("@/app/api/settings/route");
      const request = new Request("http://localhost/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          github_repo_url: "https://github.com/org/repo",
        }),
      });
      const response = await PUT(request);
      expect(response.status).toBe(400);
    });

    it("returns 400 when no fields to update", async () => {
      const { PUT } = await import("@/app/api/settings/route");
      const request = new Request("http://localhost/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const response = await PUT(request);
      expect(response.status).toBe(400);
    });
  });
});
