import { requireAdmin } from "@/lib/auth/require-admin";
import { EventList } from "@/components/admin/EventList";

export default async function AdminHome() {
  await requireAdmin();
  return <EventList />;
}
