import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { encrypt, decrypt } from "@/lib/crypto";
import type { UpdateSettingsRequest, SettingsResponse, ApiError } from "@/lib/types";

function maskKey(encrypted: string | null): string | null {
  if (!encrypted) return null;
  try {
    const value = decrypt(encrypted);
    if (value.length <= 8) return "••••••••";
    return value.slice(0, 4) + "••••••••" + value.slice(-4);
  } catch {
    return "••••••••";
  }
}

export async function GET(): Promise<NextResponse<SettingsResponse | ApiError>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Return masked version
  return NextResponse.json({
    id: profile.id,
    has_anthropic_api_key: !!profile.anthropic_api_key,
    has_github_api_key: !!profile.github_api_key,
    anthropic_api_key_masked: maskKey(profile.anthropic_api_key),
    github_api_key_masked: maskKey(profile.github_api_key),
    github_repo_url: profile.github_repo_url,
    proxy_url: profile.proxy_url,
  });
}

export async function PUT(request: Request): Promise<NextResponse<SettingsResponse | ApiError>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as UpdateSettingsRequest;
  const updates: Record<string, string | null> = {};

  if (body.anthropic_api_key !== undefined) {
    updates.anthropic_api_key = body.anthropic_api_key
      ? encrypt(body.anthropic_api_key)
      : null;
  }

  if (body.github_api_key !== undefined) {
    updates.github_api_key = body.github_api_key
      ? encrypt(body.github_api_key)
      : null;
  }

  if (body.github_repo_url !== undefined) {
    if (body.github_repo_url) {
      const gitUrlPattern = /^git@github\.com:.+\/.+\.git$/;
      if (!gitUrlPattern.test(body.github_repo_url)) {
        return NextResponse.json(
          {
            error:
              "Invalid GitHub URL format. Expected: git@github.com:ORG/REPO.git",
          },
          { status: 400 }
        );
      }
    }
    updates.github_repo_url = body.github_repo_url || null;
  }

  if (body.proxy_url !== undefined) {
    updates.proxy_url = body.proxy_url || null;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { error: "No valid fields to update" },
      { status: 400 }
    );
  }

  const { error } = await supabase
    .from("profiles")
    .update(updates)
    .eq("id", user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Return the updated masked profile
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profile) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }

  return NextResponse.json({
    id: profile.id,
    has_anthropic_api_key: !!profile.anthropic_api_key,
    has_github_api_key: !!profile.github_api_key,
    anthropic_api_key_masked: maskKey(profile.anthropic_api_key),
    github_api_key_masked: maskKey(profile.github_api_key),
    github_repo_url: profile.github_repo_url,
    proxy_url: profile.proxy_url,
  });
}
