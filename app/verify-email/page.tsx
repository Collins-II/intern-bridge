import { ActionForm } from "@/components/form";
import { AuthShell } from "@/components/auth-shell";
import { verifyCompanyEmailAction } from "@/app/actions";

export const metadata = {
  title: "Verify your work email",
  robots: { index: false, follow: false },
};

export default async function VerifyEmail({ searchParams }: PageProps<"/verify-email">) {
  const { token } = await searchParams;
  return (
    <AuthShell quote={<>Build trust with <em className="text-peach">verified details.</em></>}>
      <p className="eyebrow"><span className="dot" />Company workspace</p>
      <h1 className="h1 mt-4">Verify your email.</h1>
      <p className="mb-8 mt-2 text-sm text-muted">Confirm control of your work email to continue setting up your company account.</p>
      {token ? (
        <ActionForm action={verifyCompanyEmailAction} submit="Verify work email">
          <input type="hidden" name="token" value={token} />
        </ActionForm>
      ) : <p className="text-sm text-muted">This verification link is missing or invalid. Sign in to request another email.</p>}
    </AuthShell>
  );
}
