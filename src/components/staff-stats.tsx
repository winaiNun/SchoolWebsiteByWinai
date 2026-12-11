import Link from "next/link";
import type { Site } from "@/core/site/data";
import { label } from "@/core/site/label";
import { tenantDb } from "@/core/tenant/db";
import { mediaUrl } from "@/core/site/urls";
import { LabelHeading } from "@/components/label-heading";
import { AppIcon } from "@/components/icons/registry";
import { fullName, initialOfName } from "@/core/staff/meta";
import { StaffSpotlightCard, type StaffSpotlightItem } from "@/components/staff-spotlight-card";

const fmt = new Intl.NumberFormat("th-TH");
const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;
const ONE_DAY = 24 * 60 * 60 * 1000;

function buildSpotlight(
  staff: Array<{
    id: string;
    position: string;
    standing: string | null;
    major: string | null;
    photoKey: string | null;
    showInDirectory: boolean;
    createdAt: Date;
    person: { prefix: string | null; firstName: string; lastName: string };
  }>,
  schoolCode: string,
): StaffSpotlightItem[] {
  const nowMs = Date.now();
  const earliestMs = Math.min(...staff.map((s) => s.createdAt.getTime()));
  const directoryStaff = staff.filter((s) => s.showInDirectory);
  const newWithPhoto: StaffSpotlightItem[] = [];
  const newNoPhoto: StaffSpotlightItem[] = [];
  const regularWithPhoto: StaffSpotlightItem[] = [];
  const regularNoPhoto: StaffSpotlightItem[] = [];
  for (const s of directoryStaff) {
    const createdMs = s.createdAt.getTime();
    const isNew = nowMs - createdMs <= THIRTY_DAYS && createdMs - earliestMs > ONE_DAY;
    const item: StaffSpotlightItem = {
      id: s.id,
      name: fullName(s.person),
      initials: initialOfName(s.person),
      position: [s.position, s.standing].filter(Boolean).join(" "),
      major: s.major,
      photo: s.photoKey ? mediaUrl(schoolCode, s.photoKey) : null,
      isNew,
    };
    if (isNew) {
      if (item.photo) newWithPhoto.push(item);
      else newNoPhoto.push(item);
    } else if (item.photo) {
      regularWithPhoto.push(item);
    } else {
      regularNoPhoto.push(item);
    }
  }
  const rotate = (arr: StaffSpotlightItem[]) => {
    const offset = arr.length > 1 ? Math.floor(nowMs / (60 * 1000)) % arr.length : 0;
    return [...arr.slice(offset), ...arr.slice(0, offset)];
  };
  // Always prioritize staff with real portraits so bulk-imported staff without photos don't push portraits off the spotlight
  return [...newWithPhoto, ...rotate(regularWithPhoto), ...newNoPhoto, ...rotate(regularNoPhoto)].slice(0, 20);
}

/**
 * "สารสนเทศบุคลากรปัจจุบัน" home/about section:
 * Counts only ACTIVE staff (moved/retired staff marked INACTIVE are excluded automatically).
 */
export async function StaffStatsSection({ site }: { site: Site }) {
  if (!site.modules.staff) return null;

  const staff = await tenantDb(site.school.id).staff.findMany({
    where: { status: "ACTIVE" },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      leadership: true,
      position: true,
      standing: true,
      major: true,
      photoKey: true,
      showInDirectory: true,
      createdAt: true,
      person: { select: { prefix: true, firstName: true, lastName: true, gender: true } },
    },
  });

  const total = staff.length;
  if (total === 0) return null;

  let male = 0;
  let female = 0;
  let leaders = 0;
  let teachers = 0;
  let support = 0;
  const groupCounts = new Map<string, number>();

  for (const s of staff) {
    if (s.person.gender === "MALE") male++;
    else if (s.person.gender === "FEMALE") female++;

    if (s.leadership !== "NONE") {
      leaders++;
    } else if (/ครู|อาจารย์/.test(s.position)) {
      teachers++;
    } else {
      support++;
    }

    const bucket = s.standing ? `${s.position} (${s.standing})` : s.position;
    groupCounts.set(bucket, (groupCounts.get(bucket) ?? 0) + 1);
  }

  const genderTotal = male + female;
  const malePct = genderTotal > 0 ? Math.round((male / genderTotal) * 100) : 50;
  const femalePct = genderTotal > 0 ? 100 - malePct : 50;

  const topBuckets = [...groupCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const maxBucket = topBuckets[0]?.[1] ?? 1;

  const avatars = staff
    .filter((s) => s.showInDirectory && s.photoKey)
    .slice(0, 5)
    .map((s) => mediaUrl(site.school.code, s.photoKey!));

  const spotlightItems = buildSpotlight(staff, site.school.code);

  const unit = label(site, "staffStats.unit");
  const href = `/${site.school.code}/staff`;

  return (
    <section>
      <LabelHeading
        site={site}
        labelKey="staffStats.title"
        className="mb-4"
        action={
          <Link href={href} className="inline-flex items-center gap-1 text-sm font-medium text-[var(--brand-text,var(--brand))] hover:underline">
            {label(site, "staffStats.seeDirectory")} <AppIcon name="next" className="h-4 w-4" />
          </Link>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Column 1: Main Brand Total Card */}
        <div className="relative isolate flex flex-col justify-between gap-6 overflow-hidden rounded-[var(--radius)] bg-gradient-to-br from-[var(--brand)] to-[var(--brand-dark,var(--brand))] p-5 text-[var(--brand-fg,#fff)] shadow-sm lg:p-6">
          <span aria-hidden className="absolute -right-12 -top-12 -z-10 h-44 w-44 rounded-full bg-white/10" />
          <span aria-hidden className="absolute -bottom-16 right-12 -z-10 h-40 w-40 rounded-full bg-white/5" />

          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-sm font-medium opacity-95">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/20">
                <AppIcon name="directory" className="h-5 w-5" />
              </span>
              {label(site, "staffStats.total")}
            </span>
          </div>

          <div>
            <p className="text-5xl font-bold leading-none tabular-nums sm:text-6xl">
              {fmt.format(total)}
              <span className="ml-2 text-lg font-medium opacity-85">{unit}</span>
            </p>
            {avatars.length > 0 && (
              <div className="mt-4 flex items-center gap-3">
                <div className="flex -space-x-2.5">
                  {avatars.map((src, idx) => (
                    // eslint-disable-next-line @next/next/no-img-element -- staff portrait preview
                    <img
                      key={idx}
                      src={src}
                      alt=""
                      className="h-9 w-9 rounded-full object-cover object-top ring-2 ring-white/80"
                    />
                  ))}
                </div>
                {total > avatars.length && (
                  <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-semibold">
                    +{fmt.format(total - avatars.length)}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 border-t border-white/20 pt-3.5 text-center">
            <div>
              <p className="text-xl font-bold tabular-nums">{fmt.format(leaders)}</p>
              <p className="text-[11px] opacity-85">{label(site, "staffStats.leaders")}</p>
            </div>
            <div className="border-x border-white/20">
              <p className="text-xl font-bold tabular-nums">{fmt.format(teachers)}</p>
              <p className="text-[11px] opacity-85">{label(site, "staffStats.teachers")}</p>
            </div>
            <div>
              <p className="text-xl font-bold tabular-nums">{fmt.format(support)}</p>
              <p className="text-[11px] opacity-85">{label(site, "staffStats.support")}</p>
            </div>
          </div>
        </div>

        {/* Column 2: Gender Ratio + Top Positions stacked */}
        <div className="flex flex-col gap-4">
          <div className="card flex flex-col justify-between gap-3 p-4">
            <div className="flex items-center justify-between text-sm font-semibold">
              <span>{label(site, "staffStats.genderTitle")}</span>
              <span className="text-xs font-normal opacity-65">
                {genderTotal > 0 ? `${fmt.format(genderTotal)} ${unit}` : "—"}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-sky-50 px-3.5 py-2.5 dark:bg-sky-950/40">
                <p className="text-xs font-medium text-sky-700 dark:text-sky-300">{label(site, "staffStats.male")}</p>
                <p className="mt-0.5 text-2xl font-bold tabular-nums text-sky-900 dark:text-sky-100">
                  {fmt.format(male)} <span className="text-xs font-normal opacity-75">({malePct}%)</span>
                </p>
              </div>
              <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 dark:bg-rose-950/40">
                <p className="text-xs font-medium text-rose-700 dark:text-rose-300">{label(site, "staffStats.female")}</p>
                <p className="mt-0.5 text-2xl font-bold tabular-nums text-rose-900 dark:text-rose-100">
                  {fmt.format(female)} <span className="text-xs font-normal opacity-75">({femalePct}%)</span>
                </p>
              </div>
            </div>

            {genderTotal > 0 && (
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-black/5 dark:bg-white/10" aria-hidden>
                <div className="h-full bg-sky-500 transition-all" style={{ width: `${malePct}%` }} />
                <div className="h-full bg-rose-400 transition-all" style={{ width: `${femalePct}%` }} />
              </div>
            )}
          </div>

          <div className="card flex flex-1 flex-col justify-between gap-2.5 p-4">
            <p className="text-sm font-semibold">{label(site, "staffStats.byPosition")}</p>
            <ul className="space-y-2">
              {topBuckets.map(([name, count]) => {
                const pct = Math.max(8, Math.round((count / maxBucket) * 100));
                return (
                  <li key={name} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-medium opacity-90">{name}</span>
                      <span className="shrink-0 font-semibold tabular-nums">
                        {fmt.format(count)} {unit}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-black/5 dark:bg-white/10">
                      <div className="h-full rounded-full bg-[var(--brand)]/80" style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {/* Column 3: Full-Height Portrait Staff Spotlight */}
        {spotlightItems.length > 0 && (
          <StaffSpotlightCard
            items={spotlightItems}
            directoryHref={href}
            texts={{
              badgeNew: label(site, "staffStats.spotlightNew"),
              badgeRandom: label(site, "staffStats.spotlightRandom"),
              shuffle: label(site, "staffStats.shuffle"),
              seeDirectory: label(site, "staffStats.seeDirectory"),
            }}
          />
        )}
      </div>
    </section>
  );
}
