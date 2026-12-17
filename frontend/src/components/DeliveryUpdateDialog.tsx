import { useAddDeliveryUpdate, useDeliveryStages, useEditDeliveryUpdate } from "../api/deliveries";
import type { DeliveryUpdate } from "../api/types";
import { localToday } from "../lib/format";
import { DeliveryStagePicker } from "./DeliveryStagePicker";
import { int, RecordDialog, str, text, type Values } from "./RecordDialog";
import type { FieldDef } from "./fields";

type Props = {
  dealId: number;
  /** With an update, the dialog edits it; without, it adds one. */
  update?: DeliveryUpdate;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const FIELDS: FieldDef[] = [
  { name: "stage", label: "Stage", type: "text", required: true, full: true },
  {
    name: "percent_complete",
    label: "Percentage completed",
    type: "number",
    required: true,
    min: 0,
    max: 100,
  },
  { name: "reported_on", label: "Date reported", type: "date", required: true },
];

function initialValues(update?: DeliveryUpdate): Values {
  if (!update) return { stage: "", percent_complete: "", reported_on: localToday() };
  return {
    stage: update.stage,
    percent_complete: str(update.percent_complete),
    reported_on: update.reported_on,
  };
}

/** DLV-10: add or edit a delivery update. The server's checks (RULE-20, RULE-21) come back
 * as field errors and show beside their fields. */
export function DeliveryUpdateDialog({ dealId, update, open, onOpenChange }: Props) {
  const stages = useDeliveryStages();
  const add = useAddDeliveryUpdate();
  const edit = useEditDeliveryUpdate();

  function submit(values: Values) {
    const body = {
      stage: text(values.stage) ?? "",
      percent_complete: int(values.percent_complete) ?? 0,
      reported_on: String(values.reported_on),
    };
    return update ? edit.mutateAsync({ id: update.id, body }) : add.mutateAsync({ dealId, body });
  }

  return (
    <RecordDialog
      open={open}
      onOpenChange={onOpenChange}
      title={update ? "Edit update" : "Add update"}
      fields={FIELDS}
      initialValues={initialValues(update)}
      onSubmit={submit}
      successMessage="Update saved"
      renderField={({ field, id, value, error, onChange }) =>
        field.name === "stage" ? (
          <DeliveryStagePicker
            id={id}
            label={field.label}
            required={field.required}
            value={String(value)}
            error={error}
            stages={stages.data?.map((s) => s.name) ?? []}
            onChange={onChange}
          />
        ) : undefined
      }
    />
  );
}
