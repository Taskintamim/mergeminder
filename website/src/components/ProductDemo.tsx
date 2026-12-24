import { useId, useMemo, useState, type KeyboardEvent } from "react";
import {
  AlertTriangle,
  Check,
  FileCode2,
  GitPullRequest,
  ShieldAlert,
} from "lucide-react";
import { CHECKS, type CheckId } from "../data/checks";
import { DEMO_SCENARIOS, type DemoFinding, type DemoScenario } from "../data/demo";

function statusLabel(status: DemoScenario["files"][number]["status"]) {
  return status;
}

function checkLabel(state: DemoScenario["checks"][CheckId]) {
  if (state === "pass") {
    return "No finding";
  }
  if (state === "skip") {
    return "Incomplete";
  }
  return "Finding";
}

export function ProductDemo({ compact = false }: { compact?: boolean }) {
  const headingId = useId();
  const [scenarioId, setScenarioId] = useState(DEMO_SCENARIOS[0]?.id ?? "findings");
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [selectedCheck, setSelectedCheck] = useState<CheckId | null>(null);
  const [selectedFinding, setSelectedFinding] = useState<string | null>(null);

  const scenario = DEMO_SCENARIOS.find((item) => item.id === scenarioId) ?? DEMO_SCENARIOS[0];

  const visibleFindings = useMemo(() => {
    if (!scenario) {
      return [];
    }
    return scenario.findings.filter((finding) => {
      const fileMatch = selectedFile ? finding.evidence.includes(selectedFile) : true;
      const checkMatch = selectedCheck ? finding.checkId === selectedCheck : true;
      return fileMatch && checkMatch;
    });
  }, [scenario, selectedFile, selectedCheck]);

  const activeFinding =
    visibleFindings.find((finding) => finding.checkId === selectedFinding) ?? visibleFindings[0] ?? null;

  if (!scenario) {
    return null;
  }

  function selectScenario(id: string) {
    setScenarioId(id);
    setSelectedFile(null);
    setSelectedCheck(null);
    setSelectedFinding(null);
  }

  function onTabKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") {
      return;
    }

    event.preventDefault();
    const index = DEMO_SCENARIOS.findIndex((item) => item.id === scenario.id);
    const offset = event.key === "ArrowRight" ? 1 : -1;
    const next = DEMO_SCENARIOS[(index + offset + DEMO_SCENARIOS.length) % DEMO_SCENARIOS.length];
    if (next) {
      selectScenario(next.id);
    }
  }

  const workflowNote =
    scenario.findings.length > 0
      ? "Workflow can still succeed"
      : scenario.coverage === "incomplete"
        ? "Workflow can still succeed"
        : "No findings in this sample";

  const filterNote =
    scenario.findings.length === 0
      ? scenario.coverage === "incomplete"
        ? "No findings from the available sample data."
        : "No findings in this sample."
      : selectedFile
        ? `Filtered by file ${selectedFile}.`
        : selectedCheck
          ? `Filtered by check ${selectedCheck}.`
          : "Showing all sample findings.";

  return (
    <div className={`demo ${compact ? "demo-compact" : ""}`}>
      <div className="demo-chrome">
        <div className="demo-chrome-meta">
          <span className="demo-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <div>
            <p className="demo-kicker">Illustrative sample data</p>
            <p className="demo-note">This is not a live GitHub repository.</p>
          </div>
        </div>
        <div
          className="scenario-tabs"
          role="tablist"
          aria-label="Sample pull request scenarios"
          onKeyDown={onTabKeyDown}
        >
          {DEMO_SCENARIOS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={item.id === scenario.id}
              tabIndex={item.id === scenario.id ? 0 : -1}
              className={item.id === scenario.id ? "is-active" : undefined}
              onClick={() => selectScenario(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="demo-pr">
        <GitPullRequest size={16} strokeWidth={1.75} aria-hidden="true" />
        <div>
          <strong>
            #{scenario.prNumber} {scenario.prTitle}
          </strong>
          <span>
            {scenario.branch} · {scenario.description}
          </span>
        </div>
      </div>

      <div className="demo-status">
        <p>
          <strong>{scenario.findings.length}</strong>
          {scenario.findings.length === 1 ? " finding" : " findings"}
        </p>
        <p>
          {scenario.coverage === "incomplete" ? (
            <>
              <ShieldAlert size={14} strokeWidth={1.75} aria-hidden="true" />
              Incomplete coverage
            </>
          ) : (
            <>
              <Check size={14} strokeWidth={1.75} aria-hidden="true" />
              Coverage complete for sample data
            </>
          )}
        </p>
        <p className="demo-status-note">{workflowNote}</p>
      </div>

      <div className="demo-grid">
        <section className="demo-panel" aria-labelledby={`${headingId}-files`}>
          <h3 id={`${headingId}-files`}>Changed files</h3>
          <ul className="file-list">
            {scenario.files.map((file) => (
              <li key={file.path}>
                <button
                  type="button"
                  aria-pressed={selectedFile === file.path}
                  className={selectedFile === file.path ? "is-active" : undefined}
                  onClick={() => {
                    setSelectedFile((current) => (current === file.path ? null : file.path));
                    setSelectedFinding(null);
                  }}
                >
                  <FileCode2 size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span className="file-path">{file.path}</span>
                  <span className={`file-status status-${file.status}`}>{statusLabel(file.status)}</span>
                  <span className="file-diff">
                    +{file.additions} −{file.deletions}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="demo-panel" aria-labelledby={`${headingId}-checks`}>
          <h3 id={`${headingId}-checks`}>Deterministic checks</h3>
          <ul className="check-list">
            {CHECKS.map((check) => {
              const state = scenario.checks[check.id];
              return (
                <li key={check.id}>
                  <button
                    type="button"
                    aria-pressed={selectedCheck === check.id}
                    className={selectedCheck === check.id ? "is-active" : undefined}
                    onClick={() => {
                      setSelectedCheck((current) => (current === check.id ? null : check.id));
                      setSelectedFinding(check.id);
                    }}
                  >
                    {state === "pass" ? (
                      <Check size={15} strokeWidth={1.75} aria-hidden="true" />
                    ) : (
                      <AlertTriangle size={15} strokeWidth={1.75} aria-hidden="true" />
                    )}
                    <span>{check.id}</span>
                    <em>{checkLabel(state)}</em>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <section className="demo-panel demo-summary" aria-labelledby={`${headingId}-findings`}>
        <div className="findings-head">
          <h3 id={`${headingId}-findings`}>Analysis summary</h3>
          {scenario.coverage === "incomplete" ? (
            <p className="coverage-flag">
              <ShieldAlert size={15} strokeWidth={1.75} aria-hidden="true" />
              Incomplete coverage
            </p>
          ) : (
            <p className="coverage-ok">
              <Check size={15} strokeWidth={1.75} aria-hidden="true" />
              Coverage complete for sample data
            </p>
          )}
        </div>

        {scenario.coverageNotes.length > 0 ? (
          <ul className="coverage-notes">
            {scenario.coverageNotes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        ) : null}

        <p className="demo-feedback" aria-live="polite">
          {filterNote}
        </p>

        {visibleFindings.length === 0 ? (
          <p className="empty-findings">
            {scenario.findings.length === 0
              ? scenario.coverage === "incomplete"
                ? "No findings from the available sample data. Checks are not confirmed as passed."
                : "No completeness findings in this sample."
              : "No findings match the current file or check filter."}
          </p>
        ) : (
          <div className={`finding-layout ${compact ? "finding-layout-compact" : ""}`}>
            {compact ? null : (
              <ul className="finding-list">
                {visibleFindings.map((finding) => (
                  <li key={`${finding.checkId}-${finding.evidence.join("-")}`}>
                    <button
                      type="button"
                      aria-pressed={activeFinding?.checkId === finding.checkId}
                      className={activeFinding?.checkId === finding.checkId ? "is-active" : undefined}
                      onClick={() => setSelectedFinding(finding.checkId)}
                    >
                      <AlertTriangle size={15} strokeWidth={1.75} aria-hidden="true" />
                      <span>
                        <code>{finding.checkId}</code>
                        <em>Analyzer severity: {finding.severity}</em>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {activeFinding ? <FindingDetail finding={activeFinding} /> : null}
          </div>
        )}
      </section>
    </div>
  );
}

function FindingDetail({ finding }: { finding: DemoFinding }) {
  return (
    <article className="finding-detail">
      <p className="finding-detail-kicker">Finding details</p>
      <h4>
        <code>{finding.checkId}</code>
      </h4>
      <dl>
        <div>
          <dt>Analyzer severity</dt>
          <dd className={`severity severity-${finding.severity}`}>{finding.severity}</dd>
        </div>
        <div>
          <dt>GitHub Actions annotation</dt>
          <dd>warning</dd>
        </div>
        <div>
          <dt>Workflow result</dt>
          <dd>Success is still possible</dd>
        </div>
      </dl>
      <p>{finding.message}</p>
      <p className="evidence">Evidence: {finding.evidence.join(", ")}</p>
    </article>
  );
}
