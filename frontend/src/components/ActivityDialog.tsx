import { useSaveActivity } from "../api/activities";
import type { Activity, ActivityCreate, ActivityUpdate } from "../api/types";
import type { FieldDef } from "./fields";
import { RecordDialog, type Values, str, text } from "./RecordDialog";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Editing an existing activity. */
  activity?: Activity;
  /** Logging a new one on this contact or deal. */
  contactId?: number;
  dealId?: number;
};

function nowLocal(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ActivityDialog({ open, onOpenChange, activity, contactId, dealId }: Props) {
  const save = useSaveActivity();
  const editing = activity !== undefined;

  const fields: FieldDef[] = [
    {
      name: "type",
      label: "Type",
      type: "select",
      required: true,
      options: [
        { value: "note", label: "Note" },
        { value: "call", label: "Call" },
        { value: "email", label: "Email" },
      ],
    },
    { name: "occurred_at", label: "When", type: "datetime", required: true },
    {
      name: "description",
      label: "Description",
      type: "textarea",
      required: true,
      placeholder: "What happened, or what needs doing",
    },
    {
      name: "follow_up_date",
      label: "Follow-up date",
      type: "date",
      hint: "Shows on the dashboard until it's done",
    },
    ...(editing
      ? [{ name: "follow_up_done", label: "Follow-up done", type: "checkbox" as const }]
      : []),
  ];

  const initialValues: Values = activity
    ? {
        type: activity.type,
        occurred_at: activity.occurred_at.slice(0, 16),
        description: activity.description,
        follow_up_date: str(activity.follow_up_date),
        follow_up_done: activity.follow_up_done,
      }
    : { type: "note", occurred_at: nowLocal(), description: "", follow_up_date: "" };

  async function submit(values: Values) {
    const common = {
      type: values.type as ActivityCreate["type"],
      description: String(values.description).trim(),
      occurred_at: String(values.occurred_at),
      follow_up_date: text(values.follow_up_date),
    };
    if (editing) {
      const body: ActivityUpdate = { ...common, follow_up_done: values.follow_up_done === true };
      return save.mutateAsync({ id: activity.id, body });
    }
    const body: ActivityCreate = {
      ...common,
      contact_id: contactId ?? null,
      deal_id: dealId ?? null,
      follow_up_done: false,
    };
    return save.mutateAsync({ body });
  }

  return (
    <RecordDialog
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Edit activity" : "Log activity"}
      fields={fields}
      initialValues={initialValues}
      onSubmit={submit}
      submitLabel={editing ? "Save" : "Log activity"}
      successMessage={editing ? "Activity saved" : "Activity logged"}
    />
  );
}
