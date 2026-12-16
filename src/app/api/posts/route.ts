import { NextResponse, connection } from "next/server";
import { db } from "@/lib/db";
import { contentGraph, inputSchema } from "@/lib/ai";

export async function POST(req: Request) {
  const parsed = inputSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
  }
  try {
    const { draft, warnings } = await contentGraph.invoke({ input: parsed.data });
    const post = await db.post.create({ data: { ...parsed.data, ...draft } });
    return NextResponse.json({ post, warnings }, { status: 201 });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Generation failed, please try again" }, { status: 502 });
  }
}

export async function GET() {
    await connection();
    const posts = await db.post.findMany({
    orderBy: { createdAt: "desc" },
    include: { jobs: true, history: true },
  });
  return NextResponse.json(posts);
}