import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { contentGraph } from "@/lib/ai";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const post = await db.post.findUnique({ where: { id } });
  if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 });
  try {
    const { business, topic, audience, tone } = post;
    const { draft, warnings } = await contentGraph.invoke({ input: { business, topic, audience, tone } });
    const updated = await db.post.update({
      where: { id },
      data: { ...draft, status: "DRAFT", history: { create: { action: "REGENERATE" } } },
    });
    return NextResponse.json({ post: updated, warnings });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Regeneration failed" }, { status: 502 });
  }
}