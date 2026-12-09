import { Projector } from "@/components/game/Projector";

export default async function Screen({ params }: PageProps<"/screen/[code]">) {
  const { code } = await params;
  return <Projector code={code.toUpperCase()} />;
}
