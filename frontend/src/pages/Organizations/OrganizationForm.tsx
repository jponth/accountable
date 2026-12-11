import { useSaveOrganization } from "../../api/organizations";
import type { Organization, OrganizationCreate } from "../../api/types";
import type { FieldDef } from "../../components/fields";
import { RecordDialog, type Values, str, text } from "../../components/RecordDialog";

const FIELDS: FieldDef[] = [
  { name: "name", label: "Name", type: "text", required: true, full: true },
  { name: "industry", label: "Industry", type: "text", placeholder: "Software, Retail..." },
  { name: "website", label: "Website", type: "url", placeholder: "https://" },
  { name: "notes", label: "Notes", type: "textarea" },
];

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organization?: Pick<Organization, "id" | "name" | "industry" | "website" | "notes">;
  onSaved?: (organization: Organization) => void;
};

export function OrganizationForm({ open, onOpenChange, organization, onSaved }: Props) {
  const save = useSaveOrganization();
  const initialValues: Values = {
    name: organization?.name ?? "",
    industry: str(organization?.industry),
    website: str(organization?.website),
    notes: str(organization?.notes),
  };

  async function submit(values: Values) {
    const body: OrganizationCreate = {
      name: String(values.name).trim(),
      industry: text(values.industry),
      website: text(values.website),
      notes: text(values.notes),
    };
    const saved = await save.mutateAsync({ id: organization?.id, body });
    onSaved?.(saved);
  }

  return (
    <RecordDialog
      open={open}
      onOpenChange={onOpenChange}
      title={organization ? "Edit organization" : "New organization"}
      fields={FIELDS}
      initialValues={initialValues}
      onSubmit={submit}
      successMessage="Organization saved"
    />
  );
}
