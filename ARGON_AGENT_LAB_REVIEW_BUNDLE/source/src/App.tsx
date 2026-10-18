/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { DEFAULT_ARGON_PACK } from './core/defaultPack';
import type { ArgonAgentLabPack, GoalSpec, SwarmHandoffStep } from './core/packTypes';
import { computeDeterministicDigest, runIsolationAndHonestyAudit } from './core/engine';
import { computeSha256Hex } from './utils/environmentVerifier';
import { OverviewSection } from './components/OverviewSection';
import { GoalModeSection } from './components/GoalModeSection';
import { SwarmSection } from './components/SwarmSection';
import { SkillsPluginsSection } from './components/SkillsPluginsSection';
import { SafetyAuditorSection } from './components/SafetyAuditorSection';

type ActiveTab = 'overview' | 'goals' | 'swarm' | 'skills-plugins' | 'auditor';

export default function App() {
  const [pack, setPack] = useState<ArgonAgentLabPack>(DEFAULT_ARGON_PACK);
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [exportModalOpen, setExportModalOpen] = useState(false);

  const serializedPack = JSON.stringify(pack, null, 2);
  const auditReport = runIsolationAndHonestyAudit(serializedPack);
  const packSha256 = computeSha256Hex(serializedPack);

  const handleToggleCriterion = (
    goalId: string,
    milestoneId: string,
    criterionId: string
  ) => {
    setPack((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id !== goalId
          ? g
          : {
              ...g,
              milestones: g.milestones.map((ms) =>
                ms.id !== milestoneId
                  ? ms
                  : {
                      ...ms,
                      criteria: ms.criteria.map((c) =>
                        c.id !== criterionId ? c : { ...c, passed: !c.passed }
                      )
                    }
              )
            }
      )
    }));
  };

  const handleAddGoal = (newGoal: GoalSpec) => {
    setPack((prev) => ({
      ...prev,
      goals: [newGoal, ...prev.goals]
    }));
  };

  const handleUpdatePipeline = (nextPipeline: SwarmHandoffStep[]) => {
    setPack((prev) => ({
      ...prev,
      swarmPipeline: nextPipeline
    }));
  };

  const handleResetPipeline = () => {
    setPack((prev) => ({
      ...prev,
      swarmPipeline: DEFAULT_ARGON_PACK.swarmPipeline
    }));
  };

  const handleDownloadJson = () => {
    const blob = new Blob([serializedPack], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'argon-agent-lab.pack.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="flex flex-wrap md:flex-nowrap items-center justify-between gap-y-2 gap-x-4 md:gap-8 px-4 md:px-6 py-3.5 bg-white border-b border-slate-200">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#overview"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('overview');
          }}
          className="text-base md:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-mono"
        >
          ARGON_AGENT_LAB
        </a>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav
          aria-label="Primary Workspace Navigation"
          className="order-3 md:order-none w-full md:w-auto flex items-center gap-5 md:gap-6 text-xs md:text-sm font-medium text-slate-600 overflow-x-auto pt-1 md:pt-0 border-t md:border-t-0 border-slate-100"
        >
          <a
            href="#overview"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('overview');
            }}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'overview'
                ? 'text-slate-900 underline underline-offset-4 font-semibold'
                : 'hover:text-slate-900'
            }`}
          >
            Overview
          </a>
          <a
            href="#goals"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('goals');
            }}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'goals'
                ? 'text-slate-900 underline underline-offset-4 font-semibold'
                : 'hover:text-slate-900'
            }`}
          >
            Goal Mode
          </a>
          <a
            href="#swarm"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('swarm');
            }}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'swarm'
                ? 'text-slate-900 underline underline-offset-4 font-semibold'
                : 'hover:text-slate-900'
            }`}
          >
            Agent Swarm
          </a>
          <a
            href="#skills-plugins"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('skills-plugins');
            }}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'skills-plugins'
                ? 'text-slate-900 underline underline-offset-4 font-semibold'
                : 'hover:text-slate-900'
            }`}
          >
            Skills &amp; Plugins
          </a>
          <a
            href="#auditor"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('auditor');
            }}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'auditor'
                ? 'text-slate-900 underline underline-offset-4 font-semibold'
                : 'hover:text-slate-900'
            }`}
          >
            Safety Auditor
          </a>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setExportModalOpen(true)}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            Export Pack JSON
          </button>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8">
        {activeTab === 'overview' && (
          <OverviewSection
            pack={pack}
            auditReport={auditReport}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === 'goals' && (
          <GoalModeSection
            goals={pack.goals}
            onToggleCriterion={handleToggleCriterion}
            onAddGoal={handleAddGoal}
          />
        )}

        {activeTab === 'swarm' && (
          <SwarmSection
            roles={pack.swarmRoles}
            pipeline={pack.swarmPipeline}
            onUpdatePipeline={handleUpdatePipeline}
            onResetPipeline={handleResetPipeline}
          />
        )}

        {activeTab === 'skills-plugins' && (
          <SkillsPluginsSection
            skills={pack.skills}
            plugins={pack.plugins}
          />
        )}

        {activeTab === 'auditor' && <SafetyAuditorSection pack={pack} />}
      </main>

      {/* Export Pack Modal */}
      {exportModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="export-dialog-title"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 id="export-dialog-title" className="text-lg font-bold text-slate-900">
                  Export ARGON_AGENT_LAB Configuration Pack
                </h2>
                <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                  SHA-256: {packSha256} · Supplementary: {computeDeterministicDigest(serializedPack)}{' '}
                  · {serializedPack.length} bytes
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExportModalOpen(false)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded hover:bg-slate-200"
              >
                Close
              </button>
            </div>

            <pre className="p-3 bg-slate-50 border border-slate-200 rounded text-xs font-mono text-slate-800 max-h-80 overflow-y-auto">
              {serializedPack}
            </pre>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleDownloadJson}
                className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors"
              >
                Download argon-agent-lab.pack.json
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white px-6 py-4 text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2">
        <div>
          ARGON_AGENT_LAB — Isolated Workspace Configuration &amp; Verification Pack
        </div>
        <div className="font-mono tabular-nums">
          External API Calls: 0 · Secrets Required: 0
        </div>
      </footer>
    </div>
  );
}
