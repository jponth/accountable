"""Business rules. Every function takes a connection and runs inside the caller's
transaction (`with engine.begin() as conn:`), so a change happens completely or not at all.

One file per record type; this re-exports every name, so callers keep using `rules.<name>`."""

from ._shared import (
    Conflict,
    FieldError,
    NotFound,
    _changed,
    _get,
    _require,
    _stamp_new,
    deactivate,
    reactivate,
)
from .activities import log_activity, update_activity
from .contacts import _active_contact_id, create_contact, update_contact
from .deals import (
    MIN_GAP,
    STAGE_LABEL,
    STAGE_PROBABILITY,
    _neighbor_position,
    _top_position,
    apply_stage_change,
    create_deal,
    move_deal,
    position_between,
    renumber_column,
    update_deal,
)
from .deliveries import (
    add_update,
    set_project_manager,
    set_update_active,
    stage_for,
    update_update,
)
from .organizations import (
    create_organization,
    deactivate_organization,
    deactivate_preview,
    reactivate_organization,
    update_organization,
)

__all__ = [
    "update_update",
    "stage_for",
    "set_update_active",
    "set_project_manager",
    "add_update",
    "MIN_GAP",
    "STAGE_LABEL",
    "STAGE_PROBABILITY",
    "Conflict",
    "FieldError",
    "NotFound",
    "_active_contact_id",
    "_changed",
    "_get",
    "_neighbor_position",
    "_require",
    "_stamp_new",
    "_top_position",
    "apply_stage_change",
    "create_contact",
    "create_deal",
    "create_organization",
    "deactivate",
    "deactivate_organization",
    "deactivate_preview",
    "log_activity",
    "move_deal",
    "position_between",
    "reactivate",
    "reactivate_organization",
    "renumber_column",
    "update_activity",
    "update_contact",
    "update_deal",
    "update_organization",
]
