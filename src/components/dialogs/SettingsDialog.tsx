"use client";

import { useState, useEffect } from "react";
import { X, Key, GitBranch, ExternalLink, Check, Eye, EyeOff } from "lucide-react";

interface SettingsDialogProps {
  onClose: () => void;
}

function SecretField({
  label,
  icon,
  value,
  onChange,
  maskedValue,
  isConfigured,
  placeholder,
  fieldName,
  children,
}: {
  label: string;
  icon: React.ReactNode;
  value: string;
  onChange: (v: string) => void;
  maskedValue: string | null;
  isConfigured: boolean;
  placeholder: string;
  fieldName: string;
  children?: React.ReactNode;
}) {
  const [revealed, setRevealed] = useState(false);
  const [revealedValue, setRevealedValue] = useState<string | null>(null);
  const [revealing, setRevealing] = useState(false);

  async function handleReveal() {
    if (revealed) {
      setRevealed(false);
      return;
    }
    setRevealing(true);
    try {
      const res = await fetch("/api/settings/reveal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ field: fieldName }),
      });
      if (res.ok) {
        const data = await res.json();
        setRevealedValue(data.value);
        setRevealed(true);
      }
    } finally {
      setRevealing(false);
    }
  }

  // If user is typing a new value, show the input
  if (value) {
    return (
      <div>
        <label className="flex items-center gap-2 text-sm font-medium text-text-secondary mb-1.5">
          {icon}
          {label}
          {isConfigured && (
            <span className="text-xs text-green bg-green/10 px-2 py-0.5 rounded-full">
              Configured
            </span>
          )}
        </label>
        <input
          type="password"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full px-4 py-2.5 rounded-lg bg-bg-primary border border-border text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-purple/50 focus:border-purple transition-all"
          placeholder={placeholder}
        />
        <button
          type="button"
          onClick={() => onChange("")}
          className="mt-1 text-xs text-text-muted hover:text-text-secondary transition-colors"
        >
          Cancel change
        </button>
        {children}
      </div>
    );
  }

  return (
    <div>
      <label className="flex items-center gap-2 text-sm font-medium text-text-secondary mb-1.5">
        {icon}
        {label}
        {isConfigured && (
          <span className="text-xs text-green bg-green/10 px-2 py-0.5 rounded-full">
            Configured
          </span>
        )}
      </label>
      {isConfigured ? (
        <div className="flex items-center gap-2">
          <div className="flex-1 px-4 py-2.5 rounded-lg bg-bg-primary border border-border text-text-secondary font-mono text-sm">
            {revealed && revealedValue ? revealedValue : maskedValue || "••••••••"}
          </div>
          <button
            type="button"
            onClick={handleReveal}
            disabled={revealing}
            className="p-2.5 rounded-lg bg-bg-primary border border-border text-text-secondary hover:text-text-primary hover:border-border-hover transition-colors disabled:opacity-50"
            title={revealed ? "Hide" : "Reveal"}
          >
            {revealing ? (
              <span className="w-4 h-4 block animate-spin rounded-full border-2 border-text-muted border-t-transparent" />
            ) : revealed ? (
              <EyeOff className="w-4 h-4" />
            ) : (
              <Eye className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onChange(" ")}
            className="text-xs text-cyan hover:text-cyan-hover transition-colors whitespace-nowrap"
          >
            Change
          </button>
        </div>
      ) : (
        <input
          type="password"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full px-4 py-2.5 rounded-lg bg-bg-primary border border-border text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-purple/50 focus:border-purple transition-all"
          placeholder={placeholder}
        />
      )}
      {children}
    </div>
  );
}

export function SettingsDialog({ onClose }: SettingsDialogProps) {
  const [anthropicKey, setAnthropicKey] = useState("");
  const [githubKey, setGithubKey] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [proxyUrl, setProxyUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [hasAnthropicKey, setHasAnthropicKey] = useState(false);
  const [hasGithubKey, setHasGithubKey] = useState(false);
  const [anthropicMasked, setAnthropicMasked] = useState<string | null>(null);
  const [githubMasked, setGithubMasked] = useState<string | null>(null);
  const [showGithubInstructions, setShowGithubInstructions] = useState(false);

  useEffect(() => {
    async function loadProfile() {
      try {
        const res = await fetch("/api/settings");
        if (res.ok) {
          const data = await res.json();
          setHasAnthropicKey(data.has_anthropic_api_key);
          setHasGithubKey(data.has_github_api_key);
          setAnthropicMasked(data.anthropic_api_key_masked);
          setGithubMasked(data.github_api_key_masked);
          setRepoUrl(data.github_repo_url || "");
          setProxyUrl(data.proxy_url || "");
        }
      } finally {
        setLoadingProfile(false);
      }
    }
    loadProfile();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    setLoading(true);

    try {
      const body: Record<string, string> = {};
      if (anthropicKey.trim()) body.anthropic_api_key = anthropicKey.trim();
      if (githubKey.trim()) body.github_api_key = githubKey.trim();
      body.github_repo_url = repoUrl;
      body.proxy_url = proxyUrl;

      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Failed to save settings");
      } else {
        const data = await res.json();
        setHasAnthropicKey(data.has_anthropic_api_key);
        setHasGithubKey(data.has_github_api_key);
        setAnthropicMasked(data.anthropic_api_key_masked);
        setGithubMasked(data.github_api_key_masked);
        setAnthropicKey("");
        setGithubKey("");
        setSuccess(true);
        setTimeout(() => setSuccess(false), 3000);
      }
    } catch {
      setError("An error occurred");
    } finally {
      setLoading(false);
    }
  }

  if (loadingProfile) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
        <div className="glass rounded-2xl w-full max-w-lg p-6 bg-bg-secondary text-center text-text-secondary">
          Loading settings...
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="glass rounded-2xl w-full max-w-lg p-6 bg-bg-secondary max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-text-primary">Settings</h2>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-text-secondary hover:text-text-primary hover:bg-bg-tertiary transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red/10 border border-red/20 text-red text-sm">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-4 p-3 rounded-lg bg-green/10 border border-green/20 text-green text-sm flex items-center gap-2">
            <Check className="w-4 h-4" />
            Settings saved successfully
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <SecretField
            label="Anthropic API Key"
            icon={<Key className="w-4 h-4" />}
            value={anthropicKey}
            onChange={setAnthropicKey}
            maskedValue={anthropicMasked}
            isConfigured={hasAnthropicKey}
            placeholder="sk-ant-..."
            fieldName="anthropic_api_key"
          />

          <SecretField
            label="GitHub Personal Access Token"
            icon={<Key className="w-4 h-4" />}
            value={githubKey}
            onChange={setGithubKey}
            maskedValue={githubMasked}
            isConfigured={hasGithubKey}
            placeholder="ghp_..."
            fieldName="github_api_key"
          >
            <button
              type="button"
              onClick={() => setShowGithubInstructions(!showGithubInstructions)}
              className="mt-1.5 text-xs text-cyan hover:text-cyan-hover transition-colors flex items-center gap-1"
            >
              <ExternalLink className="w-3 h-3" />
              {showGithubInstructions ? "Hide" : "How to get a token"}
            </button>
            {showGithubInstructions && (
              <div className="mt-2 p-3 rounded-lg bg-bg-primary border border-border text-xs text-text-secondary space-y-1.5">
                <p className="font-medium text-text-primary">
                  Create a GitHub Personal Access Token:
                </p>
                <ol className="list-decimal list-inside space-y-1 ml-1">
                  <li>Go to GitHub &rarr; Settings &rarr; Developer Settings</li>
                  <li>Click &ldquo;Personal access tokens&rdquo; &rarr; &ldquo;Tokens (classic)&rdquo;</li>
                  <li>Click &ldquo;Generate new token (classic)&rdquo;</li>
                  <li>
                    Select scope: <code className="text-purple">repo</code>{" "}
                    (full control of private repositories)
                  </li>
                  <li>Click &ldquo;Generate token&rdquo; and copy it</li>
                </ol>
              </div>
            )}
          </SecretField>

          {/* GitHub Repo URL */}
          <div>
            <label className="flex items-center gap-2 text-sm font-medium text-text-secondary mb-1.5">
              <GitBranch className="w-4 h-4" />
              GitHub Repository URL
            </label>
            <input
              type="text"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              className="w-full px-4 py-2.5 rounded-lg bg-bg-primary border border-border text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-purple/50 focus:border-purple transition-all font-mono text-sm"
              placeholder="git@github.com:ORG/REPO.git"
            />
            <p className="mt-1 text-xs text-text-muted">
              Format: git@github.com:[ORG]/[REPO].git
            </p>
          </div>

          {/* HTTPS Proxy URL */}
          <div>
            <label className="flex items-center gap-2 text-sm font-medium text-text-secondary mb-1.5">
              <GitBranch className="w-4 h-4" />
              HTTPS Proxy URL
              <span className="text-xs text-text-muted">(optional)</span>
            </label>
            <input
              type="text"
              value={proxyUrl}
              onChange={(e) => setProxyUrl(e.target.value)}
              className="w-full px-4 py-2.5 rounded-lg bg-bg-primary border border-border text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-purple/50 focus:border-purple transition-all font-mono text-sm"
              placeholder="https://proxy.example.com/anthropic"
            />
            <p className="mt-1 text-xs text-text-muted">
              If set, Claude Code in the sandbox will route API calls through this proxy
            </p>
          </div>

          <div className="flex gap-3 justify-end pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm text-text-secondary hover:text-text-primary hover:bg-bg-tertiary transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-lg text-sm bg-purple hover:bg-purple-hover text-white font-medium transition-all disabled:opacity-50 shadow-lg shadow-purple-glow/20"
            >
              {loading ? "Saving..." : "Save Settings"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
