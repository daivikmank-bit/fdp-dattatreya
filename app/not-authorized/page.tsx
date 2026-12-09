import Link from "next/link";
import { ShieldAlert } from "lucide-react";

export default function NotAuthorized() {
  return (
    <main className="grid flex-1 place-items-center p-6">
      <div className="glass max-w-sm space-y-4 p-6 text-center">
        <ShieldAlert className="mx-auto text-danger" size={40} />
        <h1 className="font-display text-2xl font-bold">Not authorised</h1>
        <p className="text-white/70">This Google account can&apos;t open the facilitator control room.</p>
        <form action="/auth/signout" method="post"><button className="btn btn-ghost w-full">Sign out and try another account</button></form>
        <Link href="/" className="block text-sm text-white/50 underline">Back home</Link>
      </div>
    </main>
  );
}
