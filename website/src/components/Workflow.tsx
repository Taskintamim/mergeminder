import { useEffect, useState } from "react";
import { FileSearch, Files, GitPullRequest, ListChecks } from "lucide-react";

const STEPS = [
  {
    title: "GitHub Pull Request",
    detail: "A pull request is opened, synchronized, or reopened.",
    icon: GitPullRequest,
  },
  {
    title: "Changed File Collection",
    detail: "MergeMinder reads statuses, patches, and the base repository tree.",
    icon: Files,
  },
  {
    title: "Deterministic Analysis",
    detail: "Five path and patch checks run without an AI model.",
    icon: ListChecks,
  },
  {
    title: "Evidence-Based Findings",
    detail: "Each finding includes a check ID, analyzer severity, explanation, and file paths.",
    icon: FileSearch,
  },
] as const;

export function Workflow() {
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const timer = window.setInterval(() => {
      setActiveStep((current) => (current + 1) % STEPS.length);
    }, 2400);

    return () => window.clearInterval(timer);
  }, []);

  return (
    <ol className="workflow">
      {STEPS.map((step, index) => {
        const Icon = step.icon;
        return (
          <li key={step.title} className={index === activeStep ? "is-active" : undefined}>
            <div className="workflow-node">
              <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
            </div>
            <p className="workflow-index">{String(index + 1).padStart(2, "0")}</p>
            <h3>{step.title}</h3>
            <p>{step.detail}</p>
          </li>
        );
      })}
    </ol>
  );
}
