import { PlayShell } from "@/components/game/PlayShell";

export default async function Play({ params }: PageProps<"/play/[code]">) {
  const { code } = await params;
  return <PlayShell code={code.toUpperCase()} />;
}
