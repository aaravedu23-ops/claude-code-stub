import { Sparkles } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageBody, PageHeader } from "@/components/stub/page-header";
import { PlanPicker } from "@/components/stub/plan-picker";
import { getPlan } from "@/lib/plan";
import { requireUser } from "@/lib/session";
import { billingEnabled } from "@/lib/stripe";

export const metadata: Metadata = { title: "Stub Plus" };

const REASONS: Record<string, string> = {
  scan: "AI receipt scanning is part of Stub Plus.",
  statements: "AI statement reading is part of Stub Plus.",
  export: "Exporting to a spreadsheet is part of Stub Plus.",
  budgets: "Budgets are part of Stub Plus.",
  help: "Help chat is part of Stub Plus.",
};

export default async function PlusPage({ searchParams }: PageProps<"/plus">) {
  const user = await requireUser();
  const plan = await getPlan(user.id);
  if (plan.plus) redirect("/settings");
  const { feature } = await searchParams;
  const reason = typeof feature === "string" ? REASONS[feature] : undefined;

  return (
    <PageBody className="max-w-4xl">
      <PageHeader
        title={billingEnabled ? "Upgrade to Stub Plus" : "Stub Plus is coming soon"}
        description={
          billingEnabled
            ? reason
              ? `${reason} Upgrade to unlock it, plus everything below.`
              : "AI that reads your receipts and statements, budgets, and exports."
            : reason
              ? `${reason} You'll be able to get it here very soon.`
              : "AI that reads your receipts and statements, budgets, and exports. You'll be able to get it here very soon."
        }
      />
      <p className="mb-6 flex items-center gap-2 text-sm text-muted-foreground">
        <Sparkles className="size-4 text-primary" />
        {billingEnabled ? "$4 a month, or $40 a year. Cancel any time from Settings." : "It will be $4 a month, or $40 a year. Free keeps working the whole time."}
      </p>
      <PlanPicker from="upgrade" billingEnabled={billingEnabled} />
    </PageBody>
  );
}
