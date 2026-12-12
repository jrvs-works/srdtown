import { Link, Outlet } from "@tanstack/react-router";
import { useInbox } from "../api.ts";

/**
 * The signed-in frame: the dashboard's own pages side by side with what they
 * are. Inbox is what waits on you; Agenda is what is coming. The frame sits
 * under the site header, so the rest of Kith is still one click away, and it
 * is only as tall as its page: a short page keeps the footer on screen.
 */
export function Dashboard() {
  const inbox = useInbox();
  const waiting = inbox.data?.items.length ?? 0;
  return (
    <div className="dash">
      <nav aria-label="Dashboard" className="dash-nav">
        <Link to="/inbox" activeProps={{ "aria-current": "page" }}>
          Inbox
          {waiting > 0 ? (
            <span className="dash-count num" aria-label={`${waiting} waiting`}>
              {waiting}
            </span>
          ) : null}
        </Link>
        <Link to="/agenda" activeProps={{ "aria-current": "page" }}>
          Agenda
        </Link>
      </nav>
      <Outlet />
    </div>
  );
}

/** The inbox count beside the header's dashboard link, so what waits shows from any page. */
export function InboxCount({ waiting }: { waiting: number }) {
  return waiting > 0 ? (
    <span className="dash-count num" aria-label={`${waiting} waiting`}>
      {waiting}
    </span>
  ) : null;
}
