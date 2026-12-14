import type { Contact } from "../../api/types";
import type { Column } from "../../components/DataTable";
import { STATUS_LABEL, StatusPill } from "../../components/StatusPill";

export const contactColumns: Column<Contact>[] = [
  { accessorKey: "name", header: "Name", meta: { text: true } },
  {
    accessorKey: "organization_name",
    header: "Organization",
    meta: { text: true },
    cell: (c) => c.getValue() ?? "",
  },
  {
    accessorKey: "job_title",
    header: "Job title",
    meta: { text: true },
    cell: (c) => c.getValue() ?? "",
  },
  {
    accessorKey: "email",
    header: "Email",
    meta: { text: true },
    cell: ({ getValue }) => {
      const email = getValue() as string | null;
      return email ? (
        <a href={`mailto:${email}`} onClick={(e) => e.stopPropagation()}>
          {email}
        </a>
      ) : null;
    },
  },
  {
    accessorKey: "phone",
    header: "Phone",
    meta: { text: true },
    cell: (c) => <span className="num">{(c.getValue() as string | null) ?? ""}</span>,
  },
  {
    id: "status",
    accessorFn: (c) => STATUS_LABEL[c.status],
    header: "Status",
    meta: { text: true },
    cell: ({ row }) => <StatusPill status={row.original.status} />,
  },
];
