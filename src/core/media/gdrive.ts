import "server-only";

/**
 * Google Drive, PLAN §8.2 option A: a school shares a folder "anyone with the link can view"
 * and pastes its link. With the platform's API key we list and download the images, run them
 * through our image pipeline and keep resized copies (pages never hotlink Drive).
 */

export class DriveError extends Error {}

const FOLDER_ID = /^[a-zA-Z0-9_-]{15,}$/;
const RESOURCE_KEY = /^[a-zA-Z0-9_-]{6,80}$/;

/** Parse folder link (or "folderId:resourceKey" / bare id) -> { folderId, resourceKey }. */
export function parseDriveFolderRef(input: string): { folderId: string; resourceKey: string | null } | null {
  const s = input.trim();
  if (s.includes(":") && !s.startsWith("http")) {
    const [fid, rk] = s.split(":", 2);
    if (FOLDER_ID.test(fid) && (!rk || RESOURCE_KEY.test(rk))) {
      return { folderId: fid, resourceKey: rk || null };
    }
    return null;
  }
  if (FOLDER_ID.test(s)) return { folderId: s, resourceKey: null };
  try {
    const u = new URL(s);
    if (u.hostname !== "drive.google.com") return null;
    const m = u.pathname.match(/\/folders\/([a-zA-Z0-9_-]+)/);
    const id = m?.[1] ?? (u.pathname === "/open" ? u.searchParams.get("id") : null);
    const rk = u.searchParams.get("resourcekey");
    if (!id || !FOLDER_ID.test(id)) return null;
    return { folderId: id, resourceKey: rk && RESOURCE_KEY.test(rk) ? rk : null };
  } catch {
    return null;
  }
}

/** Encode a folder reference for storage in a single string column. */
export function encodeDriveFolderRef(folderId: string, resourceKey?: string | null) {
  return resourceKey ? `${folderId}:${resourceKey}` : folderId;
}

/** Public Google Drive URL for a folder reference (preserving resourcekey if present). */
export function driveFolderWebUrl(ref: string) {
  const parsed = parseDriveFolderRef(ref);
  if (!parsed) return `https://drive.google.com/drive/folders/${ref}`;
  return parsed.resourceKey
    ? `https://drive.google.com/drive/folders/${parsed.folderId}?resourcekey=${encodeURIComponent(parsed.resourceKey)}`
    : `https://drive.google.com/drive/folders/${parsed.folderId}`;
}

/** Folder link (or bare id) -> folder id. */
export function parseDriveFolder(input: string): string | null {
  return parseDriveFolderRef(input)?.folderId ?? null;
}

export type DriveImage = { id: string; name: string; mimeType: string; modifiedTime: string };

export type DriveEntry = {
  id: string;
  resourceKey: string | null;
  name: string;
  mimeType: string;
  isFolder: boolean;
  size: number | null;
  modifiedTime: string | null;
  webViewLink: string;
  thumbnailUrl: string | null;
};

export function isDriveKeyConfigured() {
  return Boolean(process.env.GOOGLE_API_KEY?.trim());
}

/** List both subfolders and files inside a publicly shared Google Drive folder (supports legacy resourcekey). */
export async function listDriveFolderEntries(folderRef: string, max = 150): Promise<DriveEntry[]> {
  const parsed = parseDriveFolderRef(folderRef);
  if (!parsed) throw new DriveError("รหัสโฟลเดอร์ Google Drive ไม่ถูกต้อง");
  const { folderId, resourceKey } = parsed;
  const key = apiKey();
  const q = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
  const fields = encodeURIComponent(
    "files(id,resourceKey,name,mimeType,size,modifiedTime,webViewLink,thumbnailLink,hasThumbnail)",
  );
  const url =
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=${fields}` +
    `&orderBy=folder,name&pageSize=${Math.min(max, 200)}&supportsAllDrives=true&includeItemsFromAllDrives=true&key=${encodeURIComponent(key)}`;
  const reqHeaders: Record<string, string> = {};
  if (resourceKey) reqHeaders["X-Goog-Drive-Resource-Keys"] = `${folderId}/${resourceKey}`;

  const res = await fetch(url, {
    cache: "no-store",
    headers: reqHeaders,
    signal: AbortSignal.timeout(20_000),
  }).catch(() => null);
  if (!res) throw new DriveError("เชื่อมต่อ Google Drive ไม่ได้ ลองใหม่อีกครั้ง");
  if (res.status === 404 || res.status === 403) {
    throw new DriveError('เปิดโฟลเดอร์ไม่ได้ — ตรวจว่าตั้งค่าแชร์เป็น "ทุกคนที่มีลิงก์ดูได้" แล้ว');
  }
  if (!res.ok) throw new DriveError(`Google Drive ตอบกลับผิดพลาด (${res.status})`);

  const data = (await res.json()) as {
    files?: {
      id: string;
      resourceKey?: string;
      name: string;
      mimeType: string;
      size?: string;
      modifiedTime?: string;
      webViewLink?: string;
      thumbnailLink?: string;
      hasThumbnail?: boolean;
    }[];
  };
  return (data.files ?? []).slice(0, max).map((f) => {
    const isFolder = f.mimeType === "application/vnd.google-apps.folder";
    const rk = f.resourceKey ?? null;
    const canThumb =
      !isFolder &&
      (f.hasThumbnail ||
        f.mimeType.startsWith("image/") ||
        f.mimeType === "application/pdf" ||
        f.mimeType.startsWith("application/vnd.google-apps."));
    return {
      id: f.id,
      resourceKey: rk,
      name: f.name,
      mimeType: f.mimeType,
      isFolder,
      size: f.size ? Number(f.size) : null,
      modifiedTime: f.modifiedTime ?? null,
      webViewLink:
        f.webViewLink ??
        (isFolder
          ? driveFolderWebUrl(encodeDriveFolderRef(f.id, rk))
          : `https://drive.google.com/file/d/${f.id}/view${rk ? `?resourcekey=${encodeURIComponent(rk)}` : ""}`),
      thumbnailUrl: canThumb
        ? `https://drive.google.com/thumbnail?id=${encodeURIComponent(f.id)}&sz=w480${rk ? `&resourcekey=${encodeURIComponent(rk)}` : ""}`
        : null,
    };
  });
}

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
