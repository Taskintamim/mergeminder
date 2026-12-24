import { AlertTriangle } from "lucide-react";
import { CHECKS } from "../data/checks";

export function FeatureShowcase() {
  return (
    <div className="feature-showcase">
      {CHECKS.map((check, index) => (
        <article key={check.id} className={`feature-block feature-${check.layout}`}>
          <div className="feature-copy">
            <p className="feature-index">{String(index + 1).padStart(2, "0")}</p>
            <h3>
              <code>{check.id}</code>
              {check.title}
            </h3>
            <p>{check.summary}</p>
            <p className="limit">{check.limitation}</p>
          </div>

          <div className="feature-visual">
            <pre>
              <code>{check.snippet}</code>
            </pre>
            <ul className="feature-files">
              {check.files.map((file) => (
                <li key={file.path} className={`tone-${file.tone}`}>
                  <code>{file.path}</code>
                  <span>{file.note}</span>
                </li>
              ))}
            </ul>
            <div className="feature-finding">
              <p>
                <AlertTriangle size={15} strokeWidth={1.75} aria-hidden="true" />
                Example finding
              </p>
              <p>{check.finding}</p>
              <p className="evidence">Evidence: {check.evidence.join(", ")}</p>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
