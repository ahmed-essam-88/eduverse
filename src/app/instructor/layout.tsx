import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";

export const dynamic = "force-dynamic";

export default async function InstructorLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  if (user.role !== "instructor" && user.role !== "super_admin") redirect("/dashboard?error=forbidden");
  return <AppShell user={user}>{children}</AppShell>;
}
