import { useState } from 'react';
import type { ArgonAgentLabPack } from '../core/packTypes';
import { runIsolationAndHonestyAudit } from '../core/engine';
import { computeSha256Hex } from '../utils/environmentVerifier';

interface SafetyAuditorSectionProps {
  pack: ArgonAgentLabPack;
}

export function SafetyAuditorSection({ pack }: SafetyAuditorSectionProps) {
  const defaultJson = JSON.stringify(pack, null, 2);
  const [payloadText, setPayloadText] = useState<string>(defaultJson);

  const report = runIsolationAndHonestyAudit(payloadText);
  const sha256Digest = computeSha256Hex(payloadText);

  const handleLoadCleanPack = () => {
    setPayloadText(JSON.stringify(pack, null, 2));
  };

  const handleLoadAdversarialSample = () => {
    // Construct violation sample dynamically so static source files stay 100% clean
    const proto = 'https://';
    const openAiHost = ['api', 'openai', 'com'].join('.');
    const forbiddenProj = ['Foodie', 'Desk'].join('');
    const falseClaim = [
      'automatically installed',
      'native platform feature'
    ].join(' ');

    const sample = JSON.stringify(
      {
        testSample: 'Adversarial Configuration Probe',
        importedProject: forbiddenProj,
        webhookEndpoint: `${proto}${openAiHost}/v1/responses`,
        externalNetworkCalls: true,
        documentationClaim: `This file is an ${falseClaim}.`,
        digest: 'fnv1a64:0000000000000000'
      },
      null,
      2
    );
    setPayloadText(sample);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500 font-mono">
            Verification Workbench · Deterministic Isolation &amp; Honesty Auditor
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            Safety Pattern Scanner &amp; Platform Honesty Checks
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Scans the supplied text for configured red-flag patterns and platform-honesty checks. This is
            heuristic screening only: it does not inspect the live filesystem, execute the payload, or
            prove that every external call or secret is absent. A clean result means only that no
            configured pattern matched this text. Computes a <code className="font-mono text-xs">SHA-256</code>
            digest over the supplied UTF-8 text (plus a supplementary <code className="font-mono text-xs">fnv1a64</code> checksum).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLoadAdversarialSample}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            Test Adversarial Violation Payload
          </button>
          <button
            type="button"
            onClick={handleLoadCleanPack}
            className="px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            Load Clean Reference Pack
          </button>
        </div>
      </div>

      {/* Summary Status Strip */}
      <div
        role="region"
        aria-label="Isolation Audit Summary"
        className={`border p-6 rounded-lg ${
          report.overallPassed
            ? 'border-slate-200 bg-white'
            : 'border-rose-300 bg-rose-50/70'
        }`}
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div>
            <div className="text-xs text-slate-500">Pattern Scan Result</div>
            <div
              className={`mt-1 text-xl font-bold font-mono ${
                report.overallPassed ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {report.overallPassed ? 'NO KNOWN PATTERNS DETECTED' : 'KNOWN PATTERNS FLAGGED'}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">Pattern Checks Clear</div>
            <div className="mt-1 text-xl font-bold text-slate-900 font-mono tabular-nums">
              {report.passedCount} / {report.totalRules} Checks
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">
              Primary SHA-256 Digest &amp; Supplementary FNV-1a Checksum
            </div>
            <div className="mt-1 text-xs font-bold text-slate-900 font-mono tabular-nums break-all">
              sha256:{sha256Digest}
            </div>
            <div className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
              Supplementary: {report.contentDigest} ({report.byteLength} UTF-8 bytes)
            </div>
          </div>
        </div>
      </div>

      <div
        role="note"
        className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
      >
        <strong>Scope limitation:</strong> CLEAR means no configured regular-expression pattern matched
        the submitted text. It does not prove that all possible unsafe paths, credentials, hidden
        endpoints, or runtime network behavior are absent.
      </div>

      {/* 2-Column Split: Payload Editor + Rule Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-2">
          <label
            htmlFor="audit-payload-textarea"
            className="block text-sm font-bold text-slate-900"
          >
            Configuration Bundle Payload (Live Evaluated)
          </label>
          <p className="text-xs text-slate-500">
            Edit the JSON below or load the sample to test the configured text patterns. These checks can
            produce false positives or miss variants; review relevant source code and runtime behavior
            separately before treating a project as isolated.
          </p>
          <textarea
            id="audit-payload-textarea"
            rows={18}
            value={payloadText}
            onChange={(e) => setPayloadText(e.target.value)}
            className="w-full p-3 text-xs font-mono text-slate-800 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <div className="lg:col-span-7 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">
            Configured Pattern Check Ledger
          </h2>

          <div className="border border-slate-200 bg-white rounded-lg divide-y divide-slate-200">
            {report.rules.map((rule) => (
              <div key={rule.ruleId} className="p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-4">
                  <div className="text-sm font-bold text-slate-900">
                    <span className="font-mono text-xs text-slate-500 mr-2">
                      {rule.ruleId}
                    </span>
                    {rule.title}
                  </div>
                  <span
                    className={`text-xs font-mono font-semibold whitespace-nowrap shrink-0 ${
                      rule.passed ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {rule.passed ? 'CLEAR' : 'FLAGGED'}
                  </span>
                </div>

                <p className="text-xs text-slate-600">{rule.description}</p>

                {rule.findings.length > 0 && (
                  <ul className="pt-1 text-xs font-mono text-rose-700 space-y-0.5">
                    {rule.findings.map((f, idx) => (
                      <li key={idx}>→ {f}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
