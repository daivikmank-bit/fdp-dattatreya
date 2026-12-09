import { JoinForm } from "@/components/game/JoinForm";

export default async function Join({ params }: PageProps<"/join/[code]">) {
  const { code } = await params;
  return <JoinForm code={code.toUpperCase()} />;
}
