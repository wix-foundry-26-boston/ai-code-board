import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { decrypt } from "@/lib/crypto";
import type { RevealKeyRequest, RevealKeyResponse, ApiError } from "@/lib/types";

export async function POST(request: Request): Promise<NextResponse<RevealKeyResponse | ApiError>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as RevealKeyRequest;
  const { field } = body;

  if (!["anthropic_api_key", "github_api_key"].includes(field)) {
    return NextResponse.json({ error: "Invalid field" }, { status: 400 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("anthropic_api_key, github_api_key")
    .eq("id", user.id)
    .single();

  const encryptedValue = profile?.[field] as string | null | undefined;
  if (!encryptedValue) {
    return NextResponse.json({ error: "Key not set" }, { status: 404 });
  }

  try {
    const value = decrypt(encryptedValue);
    return NextResponse.json({ value });
  } catch {
    return NextResponse.json({ error: "Failed to decrypt" }, { status: 500 });
  }
}
