import { requireAdmin } from "@/lib/auth/require-admin";
import { ReviewPanel } from "@/components/admin/ReviewPanel";

export default async function ReviewPage({ params, searchParams }: PageProps<"/admin/events/[id]/review">) {
  const { id } = await params;
  const sp = await searchParams;
  await requireAdmin(`/admin/events/${id}/review`);
  const round = Number(sp.round) >= 1 && Number(sp.round) <= 5 ? Number(sp.round) : 2;
  return <ReviewPanel id={id} initialRound={round} />;
}
