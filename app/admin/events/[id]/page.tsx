import { requireAdmin } from "@/lib/auth/require-admin";
import { ControlRoom } from "@/components/admin/ControlRoom";

export default async function EventPage({ params }: PageProps<"/admin/events/[id]">) {
  const { id } = await params;
  await requireAdmin(`/admin/events/${id}`);
  return <ControlRoom id={id} />;
}
