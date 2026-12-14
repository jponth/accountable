import { useLayoutEffect, useRef } from "react";

/**
 * Dialogs opened from code (not from a Radix Trigger) don't know where focus came from.
 * Remember the focused element when the dialog opens, and put focus back there on close.
 */
export function useReturnFocus(open: boolean) {
  const opener = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (
      open &&
      document.activeElement instanceof HTMLElement &&
      document.activeElement !== document.body
    ) {
      opener.current = document.activeElement;
    }
  }, [open]);
  return (event: Event) => {
    const element = opener.current;
    if (element?.isConnected) {
      event.preventDefault();
      element.focus();
    }
  };
}
