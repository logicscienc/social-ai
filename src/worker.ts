import { Worker, UnrecoverableError } from "bullmq";
import { connection } from "./lib/queue";
import { db } from "./lib/db";

// MOCK publishing provider: no real social media API is called
async function mockPublish() {
  await new Promise((r) => setTimeout(r, 1500));
  if (Math.random() < Number(process.env.MOCK_FAIL_RATE ?? 0.2)) {
    throw new Error("Mock provider: temporary failure");
  }
}

new Worker("publish", async (task) => {
  const job = await db.publishJob.findUnique({ where: { id: task.data.id }, include: { post: true } });
  if (!job || job.status === "PUBLISHED") return;

  if (job.post.status !== "APPROVED") {
    await db.publishJob.update({ where: { id: job.id }, data: { status: "FAILED", error: "Post is not approved" } });
    throw new UnrecoverableError("Post is not approved");
  }

  const attempts = task.attemptsMade + 1;
  await db.publishJob.update({ where: { id: job.id }, data: { status: "PROCESSING", attempts } });

  try {
    await mockPublish();
    await db.publishJob.update({
      where: { id: job.id },
      data: { status: "PUBLISHED", publishedAt: new Date(), error: null },
    });
    console.log("Published", job.id);
  } catch (e) {
    const final = attempts >= (task.opts.attempts ?? 1);
    await db.publishJob.update({
      where: { id: job.id },
      data: { status: final ? "FAILED" : "QUEUED", error: (e as Error).message },
    });
    console.log("Attempt failed", attempts, job.id);
    throw e;
  }
}, { connection });

console.log("Worker running");