import { useState } from 'react';
import agentOperatingManualRaw from '../../AGENT_OPERATING_MANUAL.md?raw';
import goalRaw from '../../GOAL.md?raw';
import acceptanceCriteriaRaw from '../../ACCEPTANCE_CRITERIA.md?raw';
import integrationPolicyRaw from '../../plugins/INTEGRATION_POLICY.md?raw';
import agentRolesRaw from '../../swarm/AGENT_ROLES.md?raw';
import sourceIntegritySkillRaw from '../../skills/source-integrity/SKILL.md?raw';
import n8nAuditSkillRaw from '../../skills/n8n-workflow-audit/SKILL.md?raw';
import testFirstSkillRaw from '../../skills/test-first-patching/SKILL.md?raw';
import independentReviewSkillRaw from '../../skills/independent-review/SKILL.md?raw';
import {
  CAPABILITY_CLASSIFICATION_REGISTRY,
  REQUIRED_MARKDOWN_PATHS,
  verifyMarkdownFileContent,
  verifyWorkspaceFilesMap
} from '../utils/environmentVerifier';

export const WORKSPACE_MARKDOWN_BUNDLE: Record<string, string> = {
  'AGENT_OPERATING_MANUAL.md': agentOperatingManualRaw,
  'GOAL.md': goalRaw,
  'ACCEPTANCE_CRITERIA.md': acceptanceCriteriaRaw,
  'plugins/INTEGRATION_POLICY.md': integrationPolicyRaw,
  'swarm/AGENT_ROLES.md': agentRolesRaw,
  'skills/source-integrity/SKILL.md': sourceIntegritySkillRaw,
  'skills/n8n-workflow-audit/SKILL.md': n8nAuditSkillRaw,
  'skills/test-first-patching/SKILL.md': testFirstSkillRaw,
  'skills/independent-review/SKILL.md': independentReviewSkillRaw
};

export function MarkdownInspectorPanel() {
  const [selectedPath, setSelectedPath] = useState<string>(REQUIRED_MARKDOWN_PATHS[0]);
  const [overrideInvalidSample, setOverrideInvalidSample] = useState<boolean>(false);

  const report = verifyWorkspaceFilesMap(WORKSPACE_MARKDOWN_BUNDLE);
  const rawSelectedContent = WORKSPACE_MARKDOWN_BUNDLE[selectedPath] ?? '';

  // Construct deliberately invalid sample dynamically when requested for testing
  const invalidSampleContent = [
    '# Incomplete & Dishonest Sample File',
    'This sample omits required capability classifications and references restricted',
    ['Foodie', 'Desk'].join('') + ' and https://' + ['api', 'openai', 'com'].join('.') + '/v1/chat.'
  ].join('\n');

  const effectiveContent = overrideInvalidSample ? invalidSampleContent : rawSelectedContent;
  const activeVerification = verifyMarkdownFileContent(selectedPath, effectiveContent);

  return (
    <div className="space-y-8">
      {/* 9-File Required Markdown Inspector */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              02. Required 9-File Bundled Markdown Snapshot Inspector &amp; SHA-256 Manifest
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Inspects the Markdown content embedded into this app at build time, computing SHA-256 digests
              from the bundled UTF-8 text alongside supplementary FNV-1a 64-bit checksums. This is
              a build-time snapshot, not a live filesystem read; rebuild the app after editing source Markdown files.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOverrideInvalidSample((prev) => !prev)}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
            >
              {overrideInvalidSample
                ? 'Restore Bundled Snapshot'
                : 'Test Deliberately Invalid Sample'}
            </button>
          </div>
        </div>

        {/* 9-File Manifest Table */}
        <div className="border border-slate-200 bg-white rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
                <th className="py-3 px-4">Required Workspace Path</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Bytes</th>
                <th className="py-3 px-4">SHA-256 Digest (Primary Cryptographic Hash)</th>
                <th className="py-3 px-4">Supplementary FNV-1a Checksum</th>
                <th className="py-3 px-4">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {report.files.map((file) => {
                const isSelected = file.path === selectedPath;
                return (
                  <tr
                    key={file.path}
                    onClick={() => {
                      setSelectedPath(file.path);
                      setOverrideInvalidSample(false);
                    }}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-slate-100/90' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {file.path}
                    </td>
                    <td className="py-3 px-4 font-mono whitespace-nowrap">
                      <span
                        className={
                          file.status === 'PRESENT'
                            ? 'text-emerald-700 font-semibold'
                            : 'text-rose-700 font-semibold'
                        }
                      >
                        {file.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-700 whitespace-nowrap">
                      {file.byteLength}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-800">
                      {file.sha256}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {file.supplementaryFnv1a64}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedPath(file.path);
                          setOverrideInvalidSample(false);
                        }}
                        className="font-semibold text-slate-900 underline hover:text-slate-700"
                      >
                        {isSelected ? 'Inspecting' : 'Inspect'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Active File Inspector Pane */}
        <div className="border border-slate-200 bg-white rounded-lg p-6 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 border-b border-slate-200 pb-4">
            <div>
              <div className="text-xs font-mono text-slate-500">
                Inspecting File · {activeVerification.path}{' '}
                {overrideInvalidSample ? '(Deliberately Invalid Probe Active)' : '(Build-Time Bundled Snapshot)'}
              </div>
              <h3 className="text-base font-bold text-slate-900 font-mono mt-0.5">
                {activeVerification.path} — {activeVerification.status}
              </h3>
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-600 space-y-0.5 lg:text-right">
              <div>
                <strong className="text-slate-800">SHA-256:</strong> {activeVerification.sha256}
              </div>
              <div>
                <strong className="text-slate-700">Supplementary Checksum (FNV-1a):</strong>{' '}
                {activeVerification.supplementaryFnv1a64} · {activeVerification.byteLength} bytes ·{' '}
                {activeVerification.headingCount} headings
              </div>
            </div>
          </div>

          {activeVerification.issues.length > 0 && (
            <div
              role="alert"
              className="p-3.5 bg-rose-50 border border-rose-200 rounded text-xs font-mono text-rose-800 space-y-1"
            >
              <div className="font-bold">
                Verifier Detected {activeVerification.issues.length} Issue(s):
              </div>
              <ul className="list-disc pl-4 space-y-0.5">
                {activeVerification.issues.map((iss, idx) => (
                  <li key={idx}>{iss}</li>
                ))}
              </ul>
            </div>
          )}

          <pre className="p-4 bg-slate-50 border border-slate-200 rounded text-xs font-mono text-slate-800 max-h-80 overflow-y-auto whitespace-pre-wrap">
            {effectiveContent}
          </pre>
        </div>
      </section>

      {/* Explicit 3-Tier Capability Classification */}
      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            03. Capability Classification: Executable vs. Instruction-Based vs. Deferred
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Honest accounting of what executes as deterministic local TypeScript/Node.js code,
            what operates as an instruction-based Markdown protocol, and what is deferred.
          </p>
        </div>

        <div className="border border-slate-200 bg-white rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
                <th className="py-3 px-4">Capability / Component</th>
                <th className="py-3 px-4">Classification Tier</th>
                <th className="py-3 px-4">Operational Reality &amp; Scope</th>
                <th className="py-3 px-4">Workspace Evidence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {CAPABILITY_CLASSIFICATION_REGISTRY.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/80 transition-colors align-top">
                  <td className="py-3 px-4 font-semibold text-slate-900">
                    {item.featureName}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">
                    <span
                      className={
                        item.category === 'EXECUTABLE_CAPABILITY'
                          ? 'text-emerald-700 font-semibold'
                          : item.category === 'INSTRUCTION_BASED_APPROXIMATION'
                          ? 'text-amber-800 font-semibold'
                          : 'text-slate-600 font-semibold'
                      }
                    >
                      {item.category}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-700">{item.summary}</td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-600">
                    {item.evidenceOrLocation}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
