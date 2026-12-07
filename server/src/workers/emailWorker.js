import { pathToFileURL } from "node:url";
import { Worker, UnrecoverableError } from "bullmq";
import { env } from "../config/env.js";
import { connectDB } from "../config/db.js";
import { getWorkerRedisConnection } from "../lib/redis.js";
import { sendMail } from "../lib/mailer.js";
import { EmailJob } from "../models/EmailJob.js";
import { User } from "../models/User.js";
import { Contact } from "../models/Contact.js";

async function processEmailJob(job) {
  const { emailJobId } = job.data;

  const emailJob = await EmailJob.findById(emailJobId);
  if (!emailJob) {
    throw new UnrecoverableError("EmailJob not found");
  }

  const [user, contact] = await Promise.all([
    User.findById(emailJob.userId),
    Contact.findById(emailJob.contactId),
  ]);

  if (!user || !contact) {
    emailJob.status = "FAILED";
    emailJob.error = "User or contact not found";
    await emailJob.save();
    throw new UnrecoverableError(emailJob.error);
  }

  const to = env.TEST_MODE ? user.email : contact.email;

  try {
    const info = await sendMail({
      to,
      subject: emailJob.subject,
      text: emailJob.body,
      replyTo: user.email,
    });

    emailJob.status = "SENT";
    emailJob.messageId = info.messageId;
    emailJob.sentAt = new Date();
    emailJob.error = undefined;
    await emailJob.save();

    return { messageId: info.messageId };
  } catch (err) {
    if (err?.code === "EAUTH") {
      emailJob.status = "FAILED";
      emailJob.error = "Mail server login failed";
      await emailJob.save();
      throw new UnrecoverableError("Mail server login failed");
    }

    const maxAttempts = job.opts?.attempts || 1;
    const isFinalAttempt = job.attemptsMade + 1 >= maxAttempts;
    if (isFinalAttempt) {
      emailJob.status = "FAILED";
      emailJob.error = err?.message || "Failed to send email";
      await emailJob.save();
    }

    throw err;
  }
}

export function startEmailWorker() {
  if (process.env.VERCEL) {
    console.log("Skipping BullMQ worker startup in serverless environment");
    return null;
  }

  if (globalThis._emailWorker) {
    return globalThis._emailWorker;
  }

  const worker = new Worker("email", processEmailJob, {
    connection: getWorkerRedisConnection(),
    concurrency: 3,
    limiter: { max: 10, duration: 60000 },
  });

  worker.on("completed", (job) => {
    console.log(`Email job ${job.id} sent`);
  });

  worker.on("failed", (job, err) => {
    console.error(`Email job ${job?.id} failed: ${err?.message}`);
  });

  globalThis._emailWorker = worker;
  console.log("Email worker started");
  return worker;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  connectDB()
    .then(() => {
      startEmailWorker();
    })
    .catch((err) => {
      console.error("Failed to start standalone email worker:", err);
      process.exit(1);
    });
}
