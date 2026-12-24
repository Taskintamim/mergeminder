import type { ReactNode } from "react";
import {
  AlertTriangle,
  BookOpen,
  FileText,
  GitPullRequest,
  Shield,
  Terminal,
} from "lucide-react";
import { FeatureShowcase } from "./components/FeatureShowcase";
import { Footer } from "./components/Footer";
import { GitHubMark } from "./components/GitHubMark";
import { Header } from "./components/Header";
import { CopyButton } from "./components/CopyButton";
import { ProductDemo } from "./components/ProductDemo";
import { Workflow } from "./components/Workflow";
import { FAQ_ITEMS } from "./data/faq";
import { CONFIG_DOCS_URL, CONFIG_YAML, INSTALL_YAML, ISSUES_URL, REPO_URL } from "./data/site";
import { useReveal } from "./hooks/useReveal";

function RevealSection({
  id,
  className,
  children,
}: {
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  const ref = useReveal<HTMLElement>();
  return (
    <section id={id} ref={ref} className={`section reveal ${className ?? ""}`}>
      {children}
    </section>
  );
}

export default function App() {
  return (
    <>
      <Header />
      <main id="main">
        <section id="top" className="hero">
          <div className="wrap hero-grid">
            <div className="hero-copy">
              <p className="hero-brand">MergeMinder</p>
              <h1>
                Don't miss
                <em> what your PR needs.</em>
              </h1>
              <p className="lede">
                A deterministic GitHub Action that looks for the supporting files a pull request
                often leaves behind: tests, environment examples, migrations, lockfiles, and
                documentation. Findings cite evidence paths. Analysis is read-only and does not
                rewrite code.
              </p>
              <div className="hero-actions">
                <a className="btn btn-primary" href={REPO_URL} target="_blank" rel="noreferrer">
                  <GitHubMark />
                  View on GitHub
                </a>
                <a className="btn btn-secondary" href="#installation">
                  Install the Action
                </a>
              </div>
              <ul className="hero-meta">
                <li>Deterministic checks</li>
                <li>Evidence-based findings</li>
                <li>Read-only analysis</li>
              </ul>
              <p className="hero-aside">
                The sample report uses illustrative data. Switch scenarios to inspect findings,
                supporting files, or incomplete coverage.
              </p>
            </div>
            <ProductDemo compact />
          </div>
        </section>

        <RevealSection id="demo">
          <div className="wrap">
            <p className="section-kicker">Interactive demo</p>
            <h2>Inspect a sample pull request</h2>
            <p className="lede">
              Switch scenarios, filter by file or check, and open a finding. The data is labeled
              sample data and does not represent a live repository.
            </p>
            <ProductDemo />
          </div>
        </RevealSection>

        <RevealSection id="features">
          <div className="wrap">
            <p className="section-kicker">Features</p>
            <h2>Five checks, five kinds of missing work</h2>
            <p className="lede">
              Each check looks for a supporting file that usually belongs with a code change.
              MergeMinder reports heuristics, not a guarantee that the pull request is complete.
            </p>
            <FeatureShowcase />
          </div>
        </RevealSection>

        <RevealSection id="how-it-works">
          <div className="wrap">
            <p className="section-kicker">How it works</p>
            <h2>From pull request to evidence</h2>
            <p className="lede">
              The Action collects the change set, runs five deterministic checks, and reports
              findings with file paths. A successful workflow can still contain findings.
            </p>
            <Workflow />
          </div>
        </RevealSection>

        <RevealSection id="installation">
          <div className="wrap install-grid">
            <div>
              <p className="section-kicker">Installation</p>
              <h2>Add the Action to a repository</h2>
              <ol className="install-steps">
                <li>
                  <strong>Create a workflow file.</strong>
                  <span>
                    In the repository that should run the checks, add{" "}
                    <code>.github/workflows/mergeminder.yml</code>. GitHub runs files in that folder
                    when the listed events occur.
                  </span>
                </li>
                <li>
                  <strong>Grant read-only permissions.</strong>
                  <span>
                    Use only <code>contents: read</code> and <code>pull-requests: read</code>. These
                    let the Action read the repository and pull request. They do not allow writes.
                  </span>
                </li>
                <li>
                  <strong>Pin the published Action.</strong>
                  <span>
                    Use the full commit SHA below. A SHA pins the exact published Action, rather than
                    a moving branch name.
                  </span>
                </li>
                <li>
                  <strong>Open a pull request.</strong>
                  <span>
                    Findings appear as GitHub warning annotations and in the job summary. The
                    workflow can still succeed.
                  </span>
                </li>
              </ol>
              <p className="limit">
                Do not add checkout, install, or build steps for MergeMinder itself. The published
                Action already contains the bundled analyzer.
              </p>
            </div>
            <div className="code-block">
              <div className="code-toolbar">
                <span>
                  <Terminal size={15} strokeWidth={1.75} aria-hidden="true" />
                  .github/workflows/mergeminder.yml
                </span>
                <CopyButton value={INSTALL_YAML} label="Copy YAML" />
              </div>
              <pre>
                <code>{INSTALL_YAML}</code>
              </pre>
            </div>
          </div>
        </RevealSection>

        <RevealSection id="configuration">
          <div className="wrap install-grid">
            <div>
              <p className="section-kicker">Configuration</p>
              <h2>Keep the defaults, or document your layout</h2>
              <p className="lede">
                MergeMinder reads <code>.mergeminder.yml</code> from the base branch. Missing
                configuration keeps advisory mode and all five checks. Invalid configuration fails
                with a clear error.
              </p>
              <p className="limit">
                Use configuration to disable a check, set custom test patterns, add environment
                example paths, or exclude generated directories. Confidence levels describe the
                available evidence; they are not a guarantee.
              </p>
              <p>
                <a href={CONFIG_DOCS_URL} target="_blank" rel="noreferrer">
                  Read the configuration reference
                </a>
              </p>
            </div>
            <div className="code-block">
              <div className="code-toolbar">
                <span>
                  <Terminal size={15} strokeWidth={1.75} aria-hidden="true" />
                  .mergeminder.yml
                </span>
                <CopyButton value={CONFIG_YAML} label="Copy YAML" />
              </div>
              <pre>
                <code>{CONFIG_YAML}</code>
              </pre>
            </div>
          </div>
        </RevealSection>

        <RevealSection id="documentation">
          <div className="wrap docs-grid">
            <div>
              <p className="section-kicker">Documentation</p>
              <h2>What the Action reads and reports</h2>
              <p className="lede">
                MergeMinder is a GitHub Action. It collects pull request files, reconstructs the file
                inventory from the base branch, and writes a Markdown summary.
              </p>
            </div>
            <dl className="spec-list">
              <div>
                <dt>
                  <GitPullRequest size={16} strokeWidth={1.75} aria-hidden="true" />
                  Trigger
                </dt>
                <dd>
                  <code>pull_request</code> opened, synchronize, and reopened.
                </dd>
              </div>
              <div>
                <dt>
                  <FileText size={16} strokeWidth={1.75} aria-hidden="true" />
                  Analyzer severity
                </dt>
                <dd>Each finding is labeled error or warning by the analyzer.</dd>
              </div>
              <div>
                <dt>
                  <AlertTriangle size={16} strokeWidth={1.75} aria-hidden="true" />
                  GitHub annotation
                </dt>
                <dd>Every finding is posted as a warning. Findings do not fail the pull request.</dd>
              </div>
              <div>
                <dt>
                  <BookOpen size={16} strokeWidth={1.75} aria-hidden="true" />
                  Workflow result
                </dt>
                <dd>
                  The Action fails when analysis cannot complete, configuration is invalid, or
                  optional enforcement is enabled. A successful advisory run can still include
                  findings.
                </dd>
              </div>
            </dl>
          </div>
        </RevealSection>

        <RevealSection id="security">
          <div className="wrap">
            <p className="section-kicker">Security</p>
            <h2>Read-only analysis with explicit limits</h2>
            <div className="security-grid">
              <article>
                <Shield size={18} strokeWidth={1.75} aria-hidden="true" />
                <h3>Permissions</h3>
                <p>The Action needs contents and pull request read access. It does not request write permissions.</p>
              </article>
              <article>
                <FileText size={18} strokeWidth={1.75} aria-hidden="true" />
                <h3>Data handling</h3>
                <p>Analysis uses GitHub API metadata, patches, and file paths. The current Action does not call an external AI API or send repository contents to an AI service.</p>
              </article>
              <article>
                <AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />
                <h3>Limitations</h3>
                <p>Heuristics can false-positive. Missing patches, API limits, and truncated trees can make coverage incomplete. Live fork PR compatibility is not yet independently verified.</p>
              </article>
            </div>
          </div>
        </RevealSection>

        <RevealSection id="faq">
          <div className="wrap">
            <p className="section-kicker">FAQ</p>
            <h2>Questions developers usually ask</h2>
            <div className="faq-list">
              {FAQ_ITEMS.map((item) => (
                <details key={item.question}>
                  <summary>{item.question}</summary>
                  <p>{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </RevealSection>

        <section className="final-cta">
          <div className="wrap final-cta-inner">
            <div>
              <h2>Review the Action on GitHub</h2>
              <p>Inspect the source, pin the published SHA, and run MergeMinder on the next pull request.</p>
            </div>
            <div className="hero-actions">
              <a className="btn btn-primary" href={REPO_URL} target="_blank" rel="noreferrer">
                <GitHubMark />
                Open repository
              </a>
              <a className="btn btn-secondary" href={ISSUES_URL} target="_blank" rel="noreferrer">
                Report an issue
              </a>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
