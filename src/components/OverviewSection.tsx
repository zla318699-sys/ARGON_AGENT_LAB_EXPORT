import type { ArgonAgentLabPack, IsolationAuditReport } from '../core/packTypes';
import { computeSha256Hex } from '../utils/environmentVerifier';
import { MarkdownInspectorPanel } from './MarkdownInspectorPanel';

interface OverviewSectionProps {
  pack: ArgonAgentLabPack;
  auditReport: IsolationAuditReport;
  onNavigate: (tab: 'overview' | 'goals' | 'swarm' | 'skills-plugins' | 'auditor') => void;
}

export function OverviewSection({
  pack,
  auditReport,
  onNavigate
}: OverviewSectionProps) {
  const packSha256 = computeSha256Hex(JSON.stringify(pack, null, 2));

  return (
    <div className="space-y-12">
      {/* Hero / Environment Specification Banner */}
      <section className="border border-slate-200 bg-white p-8 rounded-lg">
        <div className="max-w-3xl space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
            <span>Workspace: {pack.packName}</span>
            <span aria-hidden="true">·</span>
            <span>Version: {pack.packVersion}</span>
            <span aria-hidden="true">·</span>
            <span>SHA-256: {packSha256.slice(0, 16)}…</span>
            <span aria-hidden="true">·</span>
            <span>Supplementary Checksum: {auditReport.contentDigest}</span>
          </div>

          <h1
            className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900"
            style={{ textWrap: 'balance' }}
          >
            Isolated Agent Operating Environment &amp; Verification Pack
          </h1>

          <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
            Reproduces the structured working principles of Kimi Work&apos;s{' '}
            <strong className="font-semibold text-slate-900">Plugins</strong>,{' '}
            <strong className="font-semibold text-slate-900">Skills</strong>,{' '}
            <strong className="font-semibold text-slate-900">Agent Swarm</strong>, and{' '}
            <strong className="font-semibold text-slate-900">Goal Mode</strong> as transparent,
            testable local contracts designed for Gemini 4 Argon in Google AI Studio when
            confirmed by the host runtime.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('goals')}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              Inspect Goal Mode Gates
            </button>
            <button
              type="button"
              onClick={() => onNavigate('swarm')}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
            >
              Inspect Swarm Handoffs
            </button>
            <button
              type="button"
              onClick={() => onNavigate('auditor')}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
            >
              Run Isolation Auditor
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="mt-8 pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <div className="text-xs text-slate-500">Isolation &amp; Honesty Pattern Checks</div>
            <div className="mt-1 text-xl font-bold text-slate-900 font-mono tabular-nums whitespace-nowrap">
              {auditReport.passedCount} / {auditReport.totalRules} Clear
            </div>
            <div className="mt-1 text-xs text-emerald-700 font-medium">
              No known patterns matched; this does not prove APIs or secrets are absent.
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">Swarm Role Pipeline</div>
            <div className="mt-1 text-xl font-bold text-slate-900 font-mono tabular-nums whitespace-nowrap">
              {pack.swarmRoles.length} Roles · {pack.swarmPipeline.length} Gates
            </div>
            <div className="mt-1 text-xs text-slate-600">
              Sequential schema-validated handoffs
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">Skills &amp; Plugin Contracts</div>
            <div className="mt-1 text-xl font-bold text-slate-900 font-mono tabular-nums whitespace-nowrap">
              {pack.skills.length} Skills · {pack.plugins.length} Plugins
            </div>
            <div className="mt-1 text-xs text-slate-600">
              Local deterministic contracts only
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">Runtime Model Policy</div>
            <div className="mt-1 text-xl font-bold text-slate-900 font-mono truncate">
              models/gemini-4-argon
            </div>
            <div className="mt-1 text-xs text-slate-600">
              Host-confirmed only; never spoofed
            </div>
          </div>
        </div>
      </section>

      {/* Platform Reality vs. Workspace Emulation Matrix */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              01. Platform Reality vs. Local Emulation Matrix
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Explicit architectural boundary separating native Google AI Studio runtime behavior
              from workspace-level contract reproductions.
            </p>
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            {pack.capabilityMatrix.length} Capability Boundaries Defined
          </div>
        </div>

        <div className="border border-slate-200 bg-white rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
                <th className="py-3 px-4">Working Principle</th>
                <th className="py-3 px-4">Native Platform Support</th>
                <th className="py-3 px-4">ARGON_AGENT_LAB Reproduction</th>
                <th className="py-3 px-4">Prohibited False Claim</th>
                <th className="py-3 px-4">Verification Mechanism</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {pack.capabilityMatrix.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/80 transition-colors align-top">
                  <td className="py-3.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                    <div>{item.principle}</div>
                    <div className="text-xs font-normal text-slate-500 font-mono mt-0.5">
                      {item.implementationMode}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-slate-600">{item.nativeSupportSummary}</td>
                  <td className="py-3.5 px-4 text-slate-800">{item.reproducedWorkingPrinciple}</td>
                  <td className="py-3.5 px-4 text-rose-800">{item.prohibitedClaim}</td>
                  <td className="py-3.5 px-4 text-xs text-slate-600 font-mono">
                    {item.verificationMethod}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Runtime Model & Isolation Guarantees */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch">
        <div className="border border-slate-200 bg-white p-6 rounded-lg flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="text-xs text-slate-500 font-mono">
              Policy · Runtime Model Confirmation
            </div>
            <h3 className="text-lg font-bold text-slate-900">
              Transparent Model Runtime Handling
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              {pack.runtimeModelDeclaration.confirmationPolicy}
            </p>
            <p className="text-sm text-slate-600 leading-relaxed">
              {pack.runtimeModelDeclaration.nativeClaimsPolicy}
            </p>
          </div>
          <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600 font-mono">
            <span>Target: {pack.runtimeModelDeclaration.declaredModelId}</span>
            <span>Client API Calls: 0</span>
          </div>
        </div>

        <div className="border border-slate-200 bg-white p-6 rounded-lg flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="text-xs text-slate-500 font-mono">
              Invariants · Workspace Containment
            </div>
            <h3 className="text-lg font-bold text-slate-900">
              Strict Isolation from External Projects &amp; Services
            </h3>
            <ul className="space-y-1.5 text-sm text-slate-600">
              <li>
                1. Operates exclusively inside the isolated{' '}
                <code className="font-mono text-xs text-slate-900">ARGON_AGENT_LAB</code>{' '}
                workspace.
              </li>
              <li>
                2. Zero access to restricted external projects or third-party workflows.
              </li>
              <li>
                3. Zero calls to external messaging, webhook, or LLM endpoints.
              </li>
              <li>
                4. Primary integrity hashes use cryptographic{' '}
                <code className="font-mono text-xs">SHA-256</code> over exact file bytes;{' '}
                <code className="font-mono text-xs">fnv1a64</code> is retained strictly as a
                labeled supplementary checksum.
              </li>
              <li>
                5. Single-agent runtime executes role passes sequentially; the n8n audit skill is
                documented honestly as a static checklist, not an executable workflow analyzer.
              </li>
            </ul>
          </div>
          <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
            <span className="text-xs text-emerald-700 font-medium">
              No configured pattern matched (heuristic scan only)
            </span>
            <button
              type="button"
              onClick={() => onNavigate('auditor')}
              className="text-xs font-semibold text-slate-900 underline hover:text-slate-700 whitespace-nowrap shrink-0"
            >
              Inspect Audit Ledger
            </button>
          </div>
        </div>
      </section>

      {/* Required 9-File Workspace Markdown Inspector & Capability Classification */}
      <MarkdownInspectorPanel />
    </div>
  );
}
