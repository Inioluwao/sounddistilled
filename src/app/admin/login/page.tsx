import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Admin sign in" };

export default async function LoginPage() {
  if (await getCurrentAdmin()) redirect("/admin");
  return (
    <main className="login-page">
      <div className="login-card">
        <img src="/logo.jpeg" alt="" />
        <h1>Soundistilled admin</h1>
        <LoginForm />
      </div>
    </main>
  );
}
