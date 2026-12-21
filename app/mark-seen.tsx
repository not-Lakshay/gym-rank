"use client";

import { useEffect } from "react";
import { markNotificationsSeenAction } from "./actions";

/*
  Marks notifications read once the page showing them has loaded. A client
  effect rather than server work during render because the unread count is
  cached, and only a Server Action can clear that cache (see the action).
  Renders nothing. Calling it twice, as React does in development, is
  harmless: the second call finds nothing unread.
*/
export function MarkSeen() {
  useEffect(() => {
    markNotificationsSeenAction().catch(() => {});
  }, []);
  return null;
}
