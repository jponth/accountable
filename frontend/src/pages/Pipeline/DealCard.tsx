import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { ArrowRight, ExternalLink, GripVertical, MoreHorizontal, Pencil } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import type { Deal, Stage } from "../../api/types";
import { money, shortDate } from "../../lib/format";
import { STAGES } from "../../lib/stages";
import styles from "./Pipeline.module.css";

type CardProps = {
  deal: Deal;
  onMoveTo?: (deal: Deal, stage: Stage) => void;
  onEdit?: (deal: Deal) => void;
};

export function CardBody({ deal }: { deal: Deal }) {
  return (
    <>
      <span className={styles.title}>{deal.name}</span>
      <span className={styles.value}>{money(deal.value)}</span>
      <span className={styles.org}>{deal.organization_name}</span>
      <span className={`${styles.date} ${deal.is_late ? styles.lateDate : ""}`}>
        {deal.close_date
          ? deal.is_late
            ? `Late, ${shortDate(deal.close_date)}`
            : shortDate(deal.close_date)
          : ""}
      </span>
    </>
  );
}

/** The lifted copy that follows the pointer while dragging. */
export function DealCardOverlay({ deal }: { deal: Deal }) {
  return (
    <div className={`${styles.card} ${styles.lifted} ${deal.is_late ? styles.late : ""}`}>
      <CardBody deal={deal} />
    </div>
  );
}

export function DealCard({ deal, onMoveTo, onEdit }: CardProps) {
  const navigate = useNavigate();
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: deal.id,
    data: { stage: deal.stage },
  });

  return (
    <div
      ref={setNodeRef}
      data-testid={`deal-card-${deal.id}`}
      data-deal-name={deal.name}
      className={`${styles.card} ${deal.is_late ? styles.late : ""} ${isDragging ? styles.placeholder : ""}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      onPointerDown={
        listeners?.onPointerDown as React.PointerEventHandler<HTMLDivElement> | undefined
      }
    >
      <Link
        to={`/deals/${deal.id}`}
        className={styles.title}
        onClick={(e) => {
          if (isDragging) e.preventDefault();
        }}
      >
        {deal.name}
      </Link>
      <span className={styles.value}>{money(deal.value)}</span>
      <span className={styles.org}>{deal.organization_name}</span>
      <span className={`${styles.date} ${deal.is_late ? styles.lateDate : ""}`}>
        {deal.close_date
          ? deal.is_late
            ? `Late, ${shortDate(deal.close_date)}`
            : shortDate(deal.close_date)
          : ""}
      </span>
      <div className={styles.tools} onPointerDown={(e) => e.stopPropagation()}>
        <button
          type="button"
          ref={setActivatorNodeRef}
          className={`${styles.tool} ${styles.handle}`}
          {...attributes}
          aria-roledescription="draggable deal"
          aria-label={`Move ${deal.name}. Press space to pick up, arrow keys to move, space to drop.`}
          onKeyDown={
            listeners?.onKeyDown as React.KeyboardEventHandler<HTMLButtonElement> | undefined
          }
        >
          <GripVertical size={14} aria-hidden="true" />
        </button>
        <Menu.Root>
          <Menu.Trigger className={styles.tool} aria-label={`Actions for ${deal.name}`}>
            <MoreHorizontal size={14} aria-hidden="true" />
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Content className={styles.menu} align="end" sideOffset={4}>
              <Menu.Item className={styles.menuItem} onSelect={() => navigate(`/deals/${deal.id}`)}>
                <ExternalLink size={14} aria-hidden="true" />
                Open deal
              </Menu.Item>
              {onEdit && (
                <Menu.Item className={styles.menuItem} onSelect={() => onEdit(deal)}>
                  <Pencil size={14} aria-hidden="true" />
                  Edit
                </Menu.Item>
              )}
              <Menu.Separator className={styles.menuSep} />
              <Menu.Label className={styles.menuLabel}>Move to stage</Menu.Label>
              {STAGES.filter((s) => s.key !== deal.stage).map((s) => (
                <Menu.Item
                  key={s.key}
                  className={styles.menuItem}
                  onSelect={() => onMoveTo?.(deal, s.key)}
                >
                  <ArrowRight size={14} aria-hidden="true" />
                  {s.label}
                </Menu.Item>
              ))}
            </Menu.Content>
          </Menu.Portal>
        </Menu.Root>
      </div>
    </div>
  );
}
