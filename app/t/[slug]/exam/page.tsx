import { redirect } from "next/navigation";
import { requireVerified } from "@/lib/candidate-page";
import ExamClient from "@/components/ExamClient";

export const dynamic = "force-dynamic";

export default async function ExamPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = await requireVerified(slug);
  if (c.status === "SUBMITTED") redirect(`/t/${slug}`);
  return <ExamClient slug={slug} roleName={c.roleName} minutes={c.minutes} resuming={c.status === "IN_PROGRESS"} />;
}
