import { GitPullRequest } from "lucide-react";
import { REPO_URL } from "../data/site";
import { GitHubMark } from "./GitHubMark";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap footer-inner">
        <div className="brand">
          <GitPullRequest size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>MergeMinder</span>
        </div>
        <p>Don't miss what your PR needs.</p>
        <nav aria-label="Footer">
          <a href="#features">Features</a>
          <a href="#installation">Installation</a>
          <a href="#documentation">Documentation</a>
          <a href={REPO_URL} target="_blank" rel="noreferrer">
            <GitHubMark size={14} />
            Taskintamim/mergeminder
          </a>
        </nav>
      </div>
    </footer>
  );
}
