import "server-only";

/**
 * Google Drive, PLAN §8.2 option A: a school shares a folder "anyone with the link can view"
 * and pastes its link. With the platform's API key we list and download the images, run them
 * through our image pipeline and keep resized copies (pages never hotlink Drive).
 */

export class DriveError extends Error {}

const FOLDER_ID = /^[a-zA-Z0-9_-]{15,}$/;

/** Folder link (or bare id) -> folder id. */
export function parseDriveFolder(input: string): string | null {
  const s = input.trim();
  if (FOLDER_ID.test(s)) return s;
  try {
    const u = new URL(s);
    if (u.hostname !== "drive.google.com") return null;
    const m = u.pathname.match(/\/folders\/([a-zA-Z0-9_-]+)/);
    const id = m?.[1] ?? (u.pathname === "/open" ? u.searchParams.get("id") : null);
    return id && FOLDER_ID.test(id) ? id : null;
  } catch {
    return null;
  }
}

export type DriveImage = { id: string; name: string; mimeType: string; modifiedTime: string };

function apiKey() {
  const key = process.env.GOOGLE_API_KEY;
  if (!key) throw new DriveError("ยังไม่ได้ตั้งค่า GOOGLE_API_KEY ของแพลตฟอร์ม — ติดต่อแอดมินใหญ่");
  return key;
}

async function driveFetch(url: string) {
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if (!res) throw new DriveError("เชื่อมต่อ Google Drive ไม่ได้ ลองใหม่อีกครั้ง");
  if (res.status === 404 || res.status === 403) throw new DriveError("เปิดโฟลเดอร์ไม่ได้ — ตรวจว่าตั้งค่าแชร์เป็น \"ทุกคนที่มีลิงก์ดูได้\" แล้ว");
  if (!res.ok) throw new DriveError(`Google Drive ตอบกลับผิดพลาด (${res.status})`);
  return res;
}

/** All images directly inside a public folder (newest first, capped). */
export async function listFolderImages(folderId: string, max = 500): Promise<DriveImage[]> {
  const key = apiKey();
  const out: DriveImage[] = [];
  let pageToken: string | undefined;
  do {
    const q = encodeURIComponent(`'${folderId}' in parents and mimeType contains 'image/' and trashed = false`);
    const url =
      `https://www.googleapis.com/drive/v3/files?q=${q}&fields=nextPageToken,files(id,name,mimeType,modifiedTime)` +
      `&orderBy=name&pageSize=200&supportsAllDrives=true&includeItemsFromAllDrives=true&key=${encodeURIComponent(key)}` +
      (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : "");
    const data = (await (await driveFetch(url)).json()) as { files?: DriveImage[]; nextPageToken?: string };
    out.push(...(data.files ?? []));
    pageToken = data.nextPageToken;
  } while (pageToken && out.length < max);
  return out.slice(0, max);
}

/** Download one file's bytes (only works for publicly shared files). */
export async function downloadDriveFile(fileId: string, maxBytes = 20 * 1024 * 1024): Promise<Buffer> {
  const key = apiKey();
  const res = await driveFetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media&supportsAllDrives=true&key=${encodeURIComponent(key)}`);
  const len = Number(res.headers.get("content-length") ?? 0);
  if (len > maxBytes) throw new DriveError("ไฟล์ใน Drive ใหญ่เกิน 20 MB");
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > maxBytes) throw new DriveError("ไฟล์ใน Drive ใหญ่เกิน 20 MB");
  return buf;
}
