/** Short names for the generated API types. No hand-written fields. */
import type { components } from "./schema";

type S = components["schemas"];

export type Organization = S["OrganizationListItem"];
export type OrganizationDetail = S["OrganizationDetail"];
export type OrganizationCreate = S["OrganizationCreate"];
export type OrganizationUpdate = S["OrganizationUpdate"];
export type DeactivatePreview = S["DeactivatePreview"];

export type Contact = S["ContactOut"];
export type ContactDetail = S["ContactDetail"];
export type ContactCreate = S["ContactCreate"];
export type ContactUpdate = S["ContactUpdate"];
export type ContactStatus = Contact["status"];

export type Deal = S["DealOut"];
export type DealDetail = S["DealDetail"];
export type DealCreate = S["DealCreate"];
export type DealUpdate = S["DealUpdate"];
export type DealMove = S["DealMove"];
export type Stage = Deal["stage"];

export type Activity = S["ActivityOut"];
export type ActivityCreate = S["ActivityCreate"];
export type ActivityUpdate = S["ActivityUpdate"];
export type ActivityType = Activity["type"];
export type FollowUp = S["FollowUp"];
export type FollowUps = S["FollowUps"];

export type DeliveryRow = S["DeliveryRow"];
export type DeliveryDetail = S["DeliveryDetail"];
export type DeliveryUpdate = S["DeliveryUpdateOut"];
export type DeliveryUpdateCreate = S["DeliveryUpdateCreate"];
export type DeliveryUpdateChange = S["DeliveryUpdateChange"];
export type DeliveryStage = S["DeliveryStageOut"];
export type DeliveryStatus = DeliveryRow["status"];

export type Dashboard = S["Dashboard"];
export type MonthFigure = S["MonthFigure"];
export type FunnelStep = S["FunnelStep"];
export type StageFigure = S["StageFigure"];

export type SearchResults = S["SearchResults"];

export type User = S["User"];
export type AuthConfig = S["AuthConfig"];
