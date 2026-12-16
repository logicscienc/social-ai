import { NextResponse } from "next/server";
import { findUnsupportedClaims } from "@/lib/claims";
import { z } from "zod";
import { db } from "@/lib/db";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("APPROVE") }),
  z.object({ action: z.literal("REJECT") }),
  z.object({
    action: z.literal("EDIT"),
    caption: z.string().min(1),
    hashtags: z.array(z.string()),
    cta: z.string().min(1),
  }),
]);

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
  }
  if (!(await db.post.findUnique({ where: { id } }))) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }

  const { action, ...fields } = parsed.data;
  // Any edit goes back to DRAFT, so it must be approved again
  const status = action === "APPROVE" ? "APPROVED" : action === "REJECT" ? "REJECTED" : "DRAFT";

  const post = await db.post.update({
    where: { id },
    data: { ...fields, status, history: { create: { action } } },
    include: { history: true },
  });
    const warnings = findUnsupportedClaims(`${post.caption} ${post.cta} ${post.hashtags.join(" ")}`, post.business);
  return NextResponse.json({ ...post, warnings });
}