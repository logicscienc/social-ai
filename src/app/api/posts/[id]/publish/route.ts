import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { publishQueue } from "@/lib/queue";

const schema = z.object({
  platform: z.enum(["FACEBOOK", "INSTAGRAM"]),
  scheduledAt: z.string().datetime().optional(),
});

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues }, { status: 400 });

  const post = await db.post.findUnique({ where: { id } });
  if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 });
  if (post.status !== "APPROVED") {
    return NextResponse.json({ error: "Approve the post first" }, { status: 409 });
  }

  const { platform, scheduledAt } = parsed.data;
  const delay = scheduledAt ? Math.max(0, Date.parse(scheduledAt) - Date.now()) : 0;
  const status = delay ? "SCHEDULED" : "QUEUED";
  const key = `${id}_${platform}`;

  try {
    let job = await db.publishJob.upsert({
      where: { idempotencyKey: key },
      update: {},
      create: { postId: id, platform, status, scheduledAt, idempotencyKey: key },
    });
    if (job.status === "PUBLISHED" || job.status === "PROCESSING") {
      return NextResponse.json({ job, duplicate: true });
    }
    if (job.status === "FAILED") {
      await publishQueue.remove(key);
      job = await db.publishJob.update({
        where: { id: job.id },
        data: { status, scheduledAt: scheduledAt ?? null, error: null },
      });
    }
    // Same jobId is ignored by BullMQ, so no duplicate jobs
    await publishQueue.add("publish", { id: job.id }, {
      jobId: key,
      delay,
      attempts: 3,
      backoff: { type: "exponential", delay: 5000 },
    });
    return NextResponse.json({ job }, { status: 202 });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Could not queue the post" }, { status: 500 });
  }
}