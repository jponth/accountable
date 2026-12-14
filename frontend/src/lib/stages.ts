import type { Stage } from "../api/types";

export type StageInfo = {
  key: Stage;
  label: string;
  probability: number;
  isOpen: boolean;
  /** Fill color token. */
  color: string;
  /** Text color on the fill, for large text. */
  onColor: string;
};

export const STAGES: StageInfo[] = [
  {
    key: "new",
    label: "New",
    probability: 10,
    isOpen: true,
    color: "var(--primary)",
    onColor: "var(--on-bright)",
  },
  {
    key: "qualified",
    label: "Qualified",
    probability: 25,
    isOpen: true,
    color: "var(--secondary)",
    onColor: "var(--on-bright)",
  },
  {
    key: "proposal",
    label: "Proposal",
    probability: 50,
    isOpen: true,
    color: "var(--tertiary)",
    onColor: "var(--on-bright)",
  },
  {
    key: "negotiation",
    label: "Negotiation",
    probability: 75,
    isOpen: true,
    color: "var(--info)",
    onColor: "var(--on-deep)",
  },
  {
    key: "won",
    label: "Won",
    probability: 100,
    isOpen: false,
    color: "var(--ink)",
    onColor: "var(--on-strong)",
  },
  {
    key: "lost",
    label: "Lost",
    probability: 0,
    isOpen: false,
    color: "var(--lost)",
    onColor: "var(--on-bright)",
  },
];

export const OPEN_STAGES: Stage[] = STAGES.filter((s) => s.isOpen).map((s) => s.key);

const byKey = Object.fromEntries(STAGES.map((s) => [s.key, s])) as Record<Stage, StageInfo>;

export function stageInfo(stage: Stage): StageInfo {
  return byKey[stage];
}

export function isOpenStage(stage: Stage): boolean {
  return byKey[stage].isOpen;
}
