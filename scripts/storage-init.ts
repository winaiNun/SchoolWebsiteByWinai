// Creates the S3 bucket for local development: npm run storage:init
import "dotenv/config";
import { CreateBucketCommand, HeadBucketCommand } from "@aws-sdk/client-s3";
import { createS3Client } from "../src/lib/s3";

const s3 = createS3Client();
const Bucket = process.env.S3_BUCKET!;

async function main() {
  try {
    await s3.send(new HeadBucketCommand({ Bucket }));
    console.log(`bucket "${Bucket}" already exists`);
  } catch {
    await s3.send(new CreateBucketCommand({ Bucket }));
    console.log(`bucket "${Bucket}" created`);
  }
}

main();
