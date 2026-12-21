import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentCustomer } from "@/lib/customer";
import { SignInForm } from "../forms";

export const metadata = { title: "Sign in", robots: { index: false } };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function SignInPage({ searchParams }: Props) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/account";
  if (await getCurrentCustomer()) redirect(next);
  return (
    <>
      <div className="store-page-head">
        <h1>Sign in</h1>
        <p>
          New here? <Link href={`/account/register?next=${encodeURIComponent(next)}`}>Create an account</Link>. You can also check out as a guest.
        </p>
      </div>
      <SignInForm next={next} />
    </>
  );
}
