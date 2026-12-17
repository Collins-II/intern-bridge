import { requireCompany } from "@/lib/auth";
import { Payment } from "@/lib/db";
import { PAID_PLANS } from "@/lib/plans";
import { cancelSubscription, subscribe } from "@/app/actions";
import { Alert } from "@/components/ui";

export const metadata = { title: "Subscription" };

export default async function Billing({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const c = await requireCompany();
  const sp = await searchParams;
  const invoices = await Payment.find({ company_id: c.id }).sort({ id: -1 }).limit(10).lean();
  return (
    <div className="space-y-8">
      <div><h1 className="h1">Subscription</h1>
        <p className="text-sm text-muted">{c.plan.id === "none" ? "Choose a plan to unlock academics and publish opportunities." : `${c.plan.name} plan · renews ${c.renewsAt?.slice(0, 10)}`}</p></div>
      {sp.welcome && <Alert kind="ok">Welcome aboard! Pick a plan to get started.</Alert>}
      {sp.subscribed && <Alert kind="ok">Simulated subscription activated. No payment was made.</Alert>}
      <p className="border-l-2 border-accent bg-soft px-4 py-3 text-xs text-[#4e594d]">Payment simulation only: selecting a plan activates test access without charging money. Airtel Money is not connected. Do not use this as production billing.</p>

      <div className="grid gap-5 lg:grid-cols-3">
        {PAID_PLANS.map((p) => {
          const current = c.plan.id === p.id;
          return (
            <div key={p.id} className={`card flex flex-col ${current ? "ring-2 ring-brand" : ""}`}>
              <div className="flex items-center justify-between"><h2 className="font-semibold">{p.name}</h2>{current && <span className="badge-ok">Current</span>}</div>
              <p className="mt-2 text-3xl font-extrabold">${p.price}<span className="text-sm font-medium text-muted"> / mo simulated</span></p>
              <ul className="my-5 flex-1 space-y-2 text-sm">{p.features.map((f) => <li key={f} className="flex gap-2"><span className="text-accent">✓</span>{f}</li>)}</ul>
              <form action={subscribe}><input type="hidden" name="plan" value={p.id} />
                <button className={`${current ? "btn-ghost" : "btn"} w-full`}>{current ? "Simulate renewal" : `Simulate ${p.name} activation`}</button></form>
            </div>
          );
        })}
      </div>

      {c.plan.id !== "none" && (
        <form action={cancelSubscription}><button className="btn-danger">Cancel subscription</button>
          <span className="ml-3 text-xs text-muted">Open opportunities will be moved to draft.</span></form>
      )}

      {invoices.length > 0 && (
        <div className="card space-y-3"><h2 className="font-semibold">Simulated payment history</h2>
          <ul className="divide-y divide-line text-sm">
            {invoices.map((i) => <li key={i.id} className="flex justify-between py-2"><span className="capitalize">{i.plan} · {i.created_at.slice(0, 10)} · {i.payment_mode === "simulated" ? "simulated" : "legacy sandbox"}</span><span className="font-semibold">${i.amount}</span></li>)}
          </ul></div>
      )}
    </div>
  );
}
