import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSite } from "@/core/site/data";
import { label } from "@/core/site/label";
import { getStudentRounds } from "@/core/students/public";
import { GRADE_LEVELS } from "@/core/students/grades";
import { LabelHeading } from "@/components/label-heading";
import { BackLink } from "@/components/back-link";
import { StudentStatsExplorer, type ExplorerTexts } from "./explorer";

export async function generateMetadata({ params }: PageProps<"/[schoolCode]/student-stats">): Promise<Metadata> {
  const site = await getSite((await params).schoolCode);
  return site ? { title: label(site, "studentStats.pageTitle") } : {};
}

export default function StudentStatsPage(props: PageProps<"/[schoolCode]/student-stats">) {
  return (
    <Suspense fallback={<p>กำลังโหลด…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: PageProps<"/[schoolCode]/student-stats">) {
  const { schoolCode } = await params;
  const { r } = await searchParams;
  const site = await getSite(schoolCode);
  if (!site || !site.modules.students) notFound();
  const rounds = await getStudentRounds(site.school.id);

  // Templates keep their {year}/{round}/{date}/{count} placeholders; the client fills them in.
  const keep = { year: "{year}", round: "{round}", date: "{date}", count: "{count}" };
  const texts: ExplorerTexts = {
    total: label(site, "studentStats.total"),
    male: label(site, "studentStats.male"),
    female: label(site, "studentStats.female"),
    rooms: label(site, "studentStats.rooms"),
    unit: label(site, "studentStats.unit"),
    asOf: label(site, "studentStats.asOf", keep),
    roundName: label(site, "studentStats.roundName", keep),
    roundShort: label(site, "studentStats.roundShort", keep),
    pickRound: label(site, "studentStats.pickRound"),
    compare: label(site, "studentStats.compare"),
    noCompare: label(site, "studentStats.noCompare"),
    trendTitle: label(site, "studentStats.trendTitle"),
    viewTotal: label(site, "studentStats.viewTotal"),
    viewGender: label(site, "studentStats.viewGender"),
    allGrades: label(site, "studentStats.allGrades"),
    chartHint: label(site, "studentStats.chartHint"),
    byGradeTitle: label(site, "studentStats.byGradeTitle"),
    tableTitle: label(site, "studentStats.tableTitle"),
    grade: label(site, "studentStats.grade"),
    sum: label(site, "studentStats.sum"),
    roomCount: label(site, "studentStats.roomCount"),
    change: label(site, "studentStats.change"),
  };
  const gradeNames = Object.fromEntries(Object.entries(GRADE_LEVELS).map(([k, v]) => [k, v.label]));

  return (
    <div className="flex flex-col gap-6">
      <BackLink href={`/${schoolCode}`}>{label(site, "nav.home")}</BackLink>
      <LabelHeading site={site} labelKey="studentStats.pageTitle" as="h1" />
      {rounds.length === 0 ? (
        <p className="card p-6 text-center opacity-70">{label(site, "studentStats.empty")}</p>
      ) : (
        <StudentStatsExplorer rounds={rounds} texts={texts} gradeNames={gradeNames} initialRound={typeof r === "string" && rounds.some((x) => `${x.year}-${x.round}` === r) ? r : undefined} />
      )}
    </div>
  );
}
