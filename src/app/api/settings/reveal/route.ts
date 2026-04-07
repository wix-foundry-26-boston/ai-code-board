import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { decrypt } from "@/lib/crypto";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { field } = body;

  if (!["anthropic_api_key", "github_api_key"].includes(field)) {
    return NextResponse.json({ error: "Invalid field" }, { status: 400 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select(field)
    .eq("id", user.id)
    .single();

  if (!profile?.[field]) {
    return NextResponse.json({ error: "Key not set" }, { status: 404 });
  }

  try {
    const value = decrypt(profile[field]);
    return NextResponse.json({ value });
  } catch {
    return NextResponse.json({ error: "Failed to decrypt" }, { status: 500 });
  }
}
