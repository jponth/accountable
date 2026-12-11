import { useContacts } from "../../api/contacts";
import { useSaveDeal } from "../../api/deals";
import { useOrganizations } from "../../api/organizations";
import type { Deal, DealCreate, Stage } from "../../api/types";
import type { FieldDef, Option } from "../../components/fields";
import { RecordDialog, type Values, int, str, text } from "../../components/RecordDialog";
import { STAGES, stageInfo } from "../../lib/stages";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Editing an existing deal. */
  deal?: Deal;
  /** Adding from a pipeline column: the stage is fixed. */
  fixedStage?: Stage;
  /** Adding from an organization's page. */
  organizationId?: number;
  onSaved?: (deal: Deal) => void;
};

export function DealForm({ open, onOpenChange, deal, fixedStage, organizationId, onSaved }: Props) {
  const organizations = useOrganizations(false);
  const contacts = useContacts(false);
  const save = useSaveDeal();

  const orgOptions: Option[] = (organizations.data ?? []).map((o) => ({ value: String(o.id), label: o.name }));
  if (deal && !orgOptions.some((o) => o.value === String(deal.organization_id))) {
    orgOptions.unshift({ value: String(deal.organization_id), label: `${deal.organization_name} (inactive)` });
  }

  const fields = (values: Values): FieldDef[] => {
    const orgId = Number(values.organization_id) || null;
    const orgName = orgOptions.find((o) => o.value === String(orgId))?.label;
    const all = (contacts.data ?? []).map((c) => ({ value: String(c.id), label: c.name, orgId: c.organization_id }));
    if (deal?.contact_id && !all.some((c) => c.value === String(deal.contact_id))) {
      all.push({ value: String(deal.contact_id), label: `${deal.contact_name} (inactive)`, orgId: null });
    }
    const atOrg = all.filter((c) => orgId !== null && c.orgId === orgId);
    const others = all.filter((c) => !(orgId !== null && c.orgId === orgId));
    const strip = ({ value, label }: { value: string; label: string }) => ({ value, label });
    return [
      { name: "name", label: "Deal name", type: "text", required: true, full: true },
      { name: "organization_id", label: "Organization", type: "record", required: true, options: orgOptions, placeholder: "Choose an organization" },
      {
        name: "contact_id",
        label: "Main contact",
        type: "record",
        placeholder: "No main contact",
        groups: orgId ? [{ label: `At ${orgName ?? "this organization"}`, options: atOrg.map(strip) }, { label: "Other contacts", options: others.map(strip) }] : [{ label: "Contacts", options: all.map(strip) }],
      },
      ...(fixedStage
        ? []
        : [{ name: "stage", label: "Stage", type: "select" as const, required: true, options: STAGES.map((s) => ({ value: s.key, label: s.label })) }]),
      { name: "value", label: "Value (USD)", type: "number", required: true, min: 0, placeholder: "0" },
      { name: "probability", label: "Probability (%)", type: "number", required: true, min: 0, max: 100 },
      { name: "close_date", label: "Close date", type: "date" },
    ];
  };

  const stage = deal?.stage ?? fixedStage ?? "new";
  const initialValues: Values = {
    name: deal?.name ?? "",
    organization_id: str(deal?.organization_id ?? organizationId),
    contact_id: str(deal?.contact_id),
    stage,
    value: str(deal?.value),
    probability: str(deal?.probability ?? stageInfo(stage).probability),
    close_date: str(deal?.close_date),
  };

  /** Changing the stage fills in that stage's probability, so what's shown is what's saved. */
  function onValuesChange(next: Values, previous: Values): Values {
    if (next.stage !== previous.stage) {
      return { ...next, probability: String(stageInfo(next.stage as Stage).probability) };
    }
    return next;
  }

  async function submit(values: Values) {
    const body: DealCreate = {
      name: String(values.name).trim(),
      organization_id: Number(values.organization_id),
      contact_id: int(values.contact_id),
      stage: (fixedStage ?? values.stage) as Stage,
      value: Number(values.value),
      probability: Number(values.probability),
      close_date: text(values.close_date),
    };
    const saved = await save.mutateAsync({ id: deal?.id, body });
    onSaved?.(saved);
    return saved;
  }

  const title = deal ? "Edit deal" : fixedStage ? `New deal in ${stageInfo(fixedStage).label}` : "New deal";

  return (
    <RecordDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      fields={fields}
      initialValues={initialValues}
      onValuesChange={onValuesChange}
      onSubmit={submit}
      successMessage="Deal saved"
    />
  );
}
