import { Link, useRouterState } from "@tanstack/react-router";
import { useInbox, useMe } from "../api.ts";
import { initials } from "../format.ts";
import { signInHref } from "../signin.ts";
import { Button } from "@srdtown/ui/react/button";
import { InboxCount } from "./Dashboard.tsx";

/**
 * The one site header. Every signed-in page wears this same header, with the
 * same links in the same places, so moving around Kith never changes the top
 * of the screen. The organiser console copies its markup and look by hand
 * (public/console/index.html), since that page has no build step.
 *
 * `over` is for a page whose top is a hero image (a home base, a splash, the
 * slideshow): the header floats above the picture as text only, with no bar
 * behind it. Same words, same sizes, only the background goes.
 */
export function Header({ over = false }: { over?: boolean }) {
  const me = useMe().data;
  // One link for the dashboard, so the header keeps its five and fits a phone.
  // On a dashboard page it names that page; elsewhere it goes to the inbox,
  // with its count, when something waits there, and to the agenda when nothing does.
  const inbox = useInbox(me?.signedIn === true);
  const waiting = inbox.data?.items.length ?? 0;
  const path = useRouterState({ select: (state) => state.location.pathname });
  const page = path === "/inbox" || path === "/agenda" ? path : waiting > 0 || inbox.isLoading ? "/inbox" : "/agenda";
  const inDashboard = page === path;
  return (
    <header className={over ? "site-header over" : "site-header"}>
      <Link to="/" className={over ? "wordmark words-card" : "wordmark"}>
        <img src="/mark.svg" alt="" width="22" height="22" />
        Kith.town
      </Link>
      {/* Signed out, there is no app to get around: only the front page and the game pages. */}
      {me?.signedIn ? (
        <nav aria-label="Main" className="site-nav">
          <Link to="/games" activeProps={{ "aria-current": "page" }}>
            Games
          </Link>
          <Link to={page} {...(inDashboard ? { "aria-current": "page" as const } : {})}>
            {page === "/inbox" ? "Inbox" : "Agenda"}
            <InboxCount waiting={waiting} />
          </Link>
          <Link to="/coc" activeProps={{ "aria-current": "page" }}>
            Rules
          </Link>
          <Link to="/slideshow" activeProps={{ "aria-current": "page" }}>
            Slideshow
          </Link>
          {me.organiser ? <a href="/console">Organise</a> : null}
        </nav>
      ) : (
        <span />
      )}
      {me?.signedIn ? (
        <Link to="/profile" className="avatar" aria-label={`Your profile, ${me.user.name}`}>
          {me.user.avatarUrl ? <img src={me.user.avatarUrl} alt="" /> : initials(me.user.name)}
        </Link>
      ) : me ? (
        <Button variant="primary" href={signInHref()}>
          Sign in with Discord
        </Button>
      ) : null}
    </header>
  );
}
