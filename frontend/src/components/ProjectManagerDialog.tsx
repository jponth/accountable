import { useSetProjectManager } from "../api/deliveries";
import { RecordDialog, text } from "./RecordDialog";

type Props = {
  dealId: number;
  /** The current project manager, or null for a delivery that hasn't started. */
  current: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** DLV-09: one required field. Once assigned it can be changed, never emptied. */
export function ProjectManagerDialog({ dealId, current, open, onOpenChange }: Props) {
  const save = useSetProjectManager();
  return (
    <RecordDialog
      open={open}
      onOpenChange={onOpenChange}
      title={current ? "Change project manager" : "Assign project manager"}
      fields={[
        {
          name: "project_manager",
          label: "Project manager",
          type: "text",
          required: true,
          full: true,
        },
      ]}
      initialValues={{ project_manager: current ?? "" }}
      onSubmit={(values) =>
        save.mutateAsync({ dealId, projectManager: text(values.project_manager) ?? "" })
      }
      successMessage="Project manager saved"
    />
  );
}
