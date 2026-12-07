import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { candidateState } from "@/lib/data-direct";
import { candCookie, readToken } from "@/lib/session";

export const dynamic = "force-dynamic";

// Without a valid candidate cookie this only says whether the link exists / is already submitted.
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tok = await readToken((await cookies()).get(candCookie(slug))?.value);
  const verified = !!tok && tok.slug === slug;
  const state = await candidateState(slug, verified);
  return state.found ? NextResponse.json(state) : NextResponse.json(state, { status: 404 });
}
