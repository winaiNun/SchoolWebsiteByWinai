import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { tenantDb } from "@/core/tenant/db";
import { cacheForSchool } from "@/core/tenant/cache";
import { listDriveFolderEntries, type DriveEntry } from "@/core/media/gdrive";
import { mediaUrl } from "@/core/site/urls";
import type { TopicImageAspectKey, TopicImageLayoutKey, TopicItemModeKey, TopicListViewKey } from "./meta";

export type PublicTopicItem = {
  id: string;
  title: string;
  description: string | null;
  url: string | null;
  imageUrl: string | null;
  driveFolderId: string | null;
  driveEntries: DriveEntry[];
  openNewTab: boolean;
  authorName: string | null;
};

export type PublicTopicSection = {
  id: string;
  parentId: string | null;
  title: string;
  description: string | null;
  itemMode: TopicItemModeKey;
  imageLayout: TopicImageLayoutKey;
  imageAspect: TopicImageAspectKey;
  defaultView: TopicListViewKey;
  items: PublicTopicItem[];
  children: PublicTopicSection[];
};

export type PublicTopicBoard = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  slideshowId: string | null;
  sections: PublicTopicSection[];
};

export async function getPublishedTopicBoards(schoolId: string) {
  "use cache";
  cacheForSchool(schoolId);
  return tenantDb(schoolId).topicBoard.findMany({
    where: { published: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    select: {
      id: true,
      slug: true,
      title: true,
      description: true,
      _count: { select: { sections: true } },
    },
  });
}

export async function getPublicTopicBoard(schoolId: string, schoolCode: string, slug: string): Promise<PublicTopicBoard | null> {
  "use cache";
  cacheForSchool(schoolId);
  const tdb = tenantDb(schoolId);
  const board = await tdb.topicBoard.findUnique({
    where: { schoolId_slug: { schoolId, slug } },
    include: {
      sections: {
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        include: {
          items: {
            where: { approvalStatus: "APPROVED" },
            orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
          },
        },
      },
    },
  });
  if (!board || !board.published) return null;

  const map = new Map<string, PublicTopicSection>();
  for (const s of board.sections) {
    map.set(s.id, {
      id: s.id,
      parentId: s.parentId,
      title: s.title,
      description: s.description,
      itemMode: s.itemMode,
      imageLayout: s.imageLayout,
      imageAspect: s.imageAspect,
      defaultView: s.defaultView,
      items: s.items.map((it) => ({
        id: it.id,
        title: it.title,
        description: it.description,
        url: it.url,
        imageUrl: it.imageKey ? mediaUrl(schoolCode, it.imageKey) : null,
        driveFolderId: it.driveFolderId,
        driveEntries: Array.isArray(it.driveCache) ? (it.driveCache as DriveEntry[]) : [],
        openNewTab: it.openNewTab,
        authorName: it.authorName,
      })),
      children: [],
    });
  }

  const roots: PublicTopicSection[] = [];
  for (const sec of map.values()) {
    if (sec.parentId && map.has(sec.parentId)) {
      map.get(sec.parentId)!.children.push(sec);
    } else {
      roots.push(sec);
    }
  }

  return {
    id: board.id,
    slug: board.slug,
    title: board.title,
    description: board.description,
    slideshowId: board.slideshowId,
    sections: roots,
  };
}

/** Cached Google Drive folder listing (shared across visitors for minutes to protect API quota). */
export async function getCachedDriveFolderEntries(folderId: string): Promise<DriveEntry[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(`gdrive-folder:${folderId}`);
  return listDriveFolderEntries(folderId);
}
