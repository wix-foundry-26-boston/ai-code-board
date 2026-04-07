import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { generateText } from "ai";
import { gateway } from "ai";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: tasks, error } = await supabase
    .from("tasks")
    .select("*")
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(tasks);
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { description } = body;

  if (!description?.trim()) {
    return NextResponse.json(
      { error: "Description is required" },
      { status: 400 }
    );
  }

  // Generate title using Vercel AI Gateway with a cheap model
  let title = description.trim().split("\n")[0].slice(0, 60);
  try {
    const { text } = await generateText({
      model: gateway("google/gemini-2.0-flash"),
      maxOutputTokens: 30,
      prompt: `Generate a short task title (max 6 words, no quotes, no markdown) for this coding task:\n\n${description.trim().slice(0, 500)}`,
    });
    if (text.trim()) {
      title = text.trim().replace(/^["']|["']$/g, "");
    }
  } catch {
    // Fallback already set above
  }

  const { data: task, error } = await supabase
    .from("tasks")
    .insert({
      user_id: user.id,
      title,
      description: description.trim(),
      status: "open",
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(task, { status: 201 });
}
