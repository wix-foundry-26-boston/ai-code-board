import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { SettingsDialog } from "@/components/dialogs/SettingsDialog";

beforeEach(() => {
  vi.restoreAllMocks();
  // Mock the settings fetch so the dialog finishes loading
  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      has_anthropic_api_key: false,
      has_github_api_key: false,
      anthropic_api_key_masked: null,
      github_api_key_masked: null,
      github_repo_url: "",
      proxy_url: "",
    }),
  });
});

afterEach(cleanup);

describe("SettingsDialog", () => {
  it("shows Anthropic API key instructions when clicking 'How to get a key'", async () => {
    render(<SettingsDialog onClose={vi.fn()} />);

    // Wait for the dialog to finish loading
    await waitFor(() => {
      expect(screen.getByText("How to get a key")).toBeInTheDocument();
    });

    // Instructions should not be visible yet
    expect(
      screen.queryByText("Create an Anthropic API Key:")
    ).not.toBeInTheDocument();

    // Click the button
    fireEvent.click(screen.getByText("How to get a key"));

    // Instructions should now be visible
    expect(
      screen.getByText("Create an Anthropic API Key:")
    ).toBeInTheDocument();
    expect(screen.getByText(/platform\.claude\.com/)).toBeInTheDocument();
    expect(screen.getByText(/Get API Key/)).toBeInTheDocument();
    expect(screen.getByText(/Create Key/)).toBeInTheDocument();
  });

  it("hides Anthropic API key instructions when clicking the button again", async () => {
    render(<SettingsDialog onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText("How to get a key")).toBeInTheDocument();
    });

    // Open
    fireEvent.click(screen.getByText("How to get a key"));
    expect(
      screen.getByText("Create an Anthropic API Key:")
    ).toBeInTheDocument();

    // The button text changes to "Hide" — click it
    fireEvent.click(screen.getByText("Hide", { selector: "button" }));

    expect(
      screen.queryByText("Create an Anthropic API Key:")
    ).not.toBeInTheDocument();
  });
});
