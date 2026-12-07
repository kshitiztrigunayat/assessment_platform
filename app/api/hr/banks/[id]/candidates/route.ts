import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { hrGuard } from "@/lib/auth";
import { makeSlug } from "@/lib/slug";
import { normEmail, validateCandidates, type CandidateInput } from "@/lib/validate";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await hrGuard();
  if (denied) return denied;
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const errors = validateCandidates(body.candidates);
  if (errors.length) return NextResponse.json({ error: "Invalid candidate list", errors }, { status: 400 });
  const input = body.candidates as CandidateInput[];

  const bank = await db.questionBank.findUnique({ where: { id }, include: { role: true } });
  if (!bank) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!bank.approvedAt || !bank.isActive)
    return NextResponse.json({ error: "Candidates can only be added to an approved, current question bank." }, { status: 409 });

  // Duplicate check is per role (across every bank version), not just this bank.
  const existing = await db.candidate.findMany({ where: { bank: { roleId: bank.roleId } }, select: { email: true } });
  const have = new Set(existing.map((c) => normEmail(c.email)));
  const dupes = input.filter((c) => have.has(normEmail(c.email))).map((c) => c.email);
  if (dupes.length) return NextResponse.json({ error: "Some emails already have an exam for this role", errors: dupes.map((e) => `${e} already exists`) }, { status: 409 });

  const taken = new Set((await db.candidate.findMany({ select: { slug: true } })).map((c) => c.slug));
  const created = await db.$transaction(
    input.map((c) =>
      db.candidate.create({
        data: { name: c.name.trim().replace(/\s+/g, " "), email: c.email.trim(), slug: makeSlug(c.name, bank.role.name, taken), bankId: bank.id },
        select: { id: true, slug: true },
      }),
    ),
  );
  return NextResponse.json({ created: created.length }, { status: 201 });
}
