import { useEffect, useId, useState } from "react";
import { GitPullRequest, Menu, X } from "lucide-react";
import { NAV_ITEMS, REPO_URL } from "../data/site";
import { GitHubMark } from "./GitHubMark";

export function Header() {
  const [open, setOpen] = useState(false);
  const menuId = useId();

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <header className="site-header">
      <div className="wrap header-inner">
        <a className="brand" href="#top">
          <GitPullRequest size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>MergeMinder</span>
        </a>

        <nav className="nav-desktop" aria-label="Primary">
          {NAV_ITEMS.map((item) => (
            <a key={item.href} href={item.href}>
              {item.label}
            </a>
          ))}
        </nav>

        <div className="header-actions">
          <a className="btn btn-primary" href={REPO_URL} target="_blank" rel="noreferrer">
            <GitHubMark />
            GitHub
          </a>
          <button
            className="icon-btn nav-toggle"
            type="button"
            aria-expanded={open}
            aria-controls={menuId}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X size={18} strokeWidth={1.75} /> : <Menu size={18} strokeWidth={1.75} />}
            <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
          </button>
        </div>
      </div>

      {open ? (
        <nav id={menuId} className="nav-mobile" aria-label="Mobile">
          {NAV_ITEMS.map((item) => (
            <a key={item.href} href={item.href} onClick={() => setOpen(false)}>
              {item.label}
            </a>
          ))}
          <a href={REPO_URL} target="_blank" rel="noreferrer" onClick={() => setOpen(false)}>
            GitHub repository
          </a>
        </nav>
      ) : null}
    </header>
  );
}
