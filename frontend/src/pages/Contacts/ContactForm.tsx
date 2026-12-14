import { useSaveContact } from "../../api/contacts";
import { useOrganizations } from "../../api/organizations";
import type { Contact, ContactCreate, ContactStatus } from "../../api/types";
import type { FieldDef, Option } from "../../components/fields";
import { RecordDialog, type Values, int, str, text } from "../../components/RecordDialog";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contact?: Contact;
  organizationId?: number;
  onSaved?: (contact: Contact) => void;
};

export function ContactForm({ open, onOpenChange, contact, organizationId, onSaved }: Props) {
  const organizations = useOrganizations(false);
  const save = useSaveContact();

  const orgOptions: Option[] = (organizations.data ?? []).map((o) => ({
    value: String(o.id),
    label: o.name,
  }));
  if (
    contact?.organization_id &&
    !orgOptions.some((o) => o.value === String(contact.organization_id))
  ) {
    orgOptions.unshift({
      value: String(contact.organization_id),
      label: `${contact.organization_name} (inactive)`,
    });
  }

  const fields: FieldDef[] = [
    { name: "name", label: "Name", type: "text", required: true },
    {
      name: "status",
      label: "Status",
      type: "select",
      required: true,
      options: [
        { value: "lead", label: "Lead" },
        { value: "qualified", label: "Qualified" },
        { value: "customer", label: "Customer" },
      ],
    },
    {
      name: "organization_id",
      label: "Organization",
      type: "record",
      options: orgOptions,
      placeholder: "No organization",
    },
    { name: "job_title", label: "Job title", type: "text" },
    { name: "email", label: "Email", type: "email" },
    { name: "phone", label: "Phone", type: "text" },
  ];

  const initialValues: Values = {
    name: contact?.name ?? "",
    status: contact?.status ?? "lead",
    organization_id: str(contact?.organization_id ?? organizationId),
    job_title: str(contact?.job_title),
    email: str(contact?.email),
    phone: str(contact?.phone),
  };

  async function submit(values: Values) {
    const body: ContactCreate = {
      name: String(values.name).trim(),
      status: values.status as ContactStatus,
      organization_id: int(values.organization_id),
      job_title: text(values.job_title),
      email: text(values.email),
      phone: text(values.phone),
    };
    const saved = await save.mutateAsync({ id: contact?.id, body });
    onSaved?.(saved);
  }

  return (
    <RecordDialog
      open={open}
      onOpenChange={onOpenChange}
      title={contact ? "Edit contact" : "New contact"}
      fields={fields}
      initialValues={initialValues}
      onSubmit={submit}
      successMessage="Contact saved"
    />
  );
}
