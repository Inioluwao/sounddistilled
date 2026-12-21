import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentCustomer } from "@/lib/customer";
import { RegisterForm } from "../forms";

export const metadata = { title: "Create an account", robots: { index: false } };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function RegisterPage({ searchParams }: Props) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/account";
  if (await getCurrentCustomer()) redirect(next);
  return (
    <>
      <div className="store-page-head">
        <h1>Create an account</h1>
        <p>
          See your orders in one place and check out faster. Already have one? <Link href={`/account/sign-in?next=${encodeURIComponent(next)}`}>Sign in</Link>.
        </p>
      </div>
      <RegisterForm next={next} />
    </>
  );
}
