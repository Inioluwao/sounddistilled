import { NewPasswordForm, RequestResetForm } from "../forms";

export const metadata = { title: "Reset your password", robots: { index: false } };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function ResetPage({ searchParams }: Props) {
  const token = (await searchParams).token;
  return (
    <>
      <div className="store-page-head">
        <h1>{typeof token === "string" ? "Set a new password" : "Reset your password"}</h1>
        {typeof token !== "string" && <p>Enter your account email and we&apos;ll send you a link to set a new password.</p>}
      </div>
      {typeof token === "string" ? <NewPasswordForm token={token} /> : <RequestResetForm />}
    </>
  );
}
