import { useState } from 'react';
import type { SwarmAgentRole, SwarmHandoffStep } from '../core/packTypes';
import { validateSwarmPipeline } from '../core/engine';

interface SwarmSectionProps {
  roles: SwarmAgentRole[];
  pipeline: SwarmHandoffStep[];
  onUpdatePipeline: (nextPipeline: SwarmHandoffStep[]) => void;
  onResetPipeline: () => void;
}

export function SwarmSection({
  roles,
  pipeline,
  onUpdatePipeline,
  onResetPipeline
}: SwarmSectionProps) {
  const [selectedRoleId, setSelectedRoleId] = useState<string>(roles[0]?.id ?? '');
  const validation = validateSwarmPipeline(roles, pipeline);

  const injectSelfHandoffFault = () => {
    const hasFault = pipeline.some((s) => s.id === 'step-fault-self');
    if (hasFault) return;
    onUpdatePipeline([
      ...pipeline,
      {
        id: 'step-fault-self',
        stepOrder: pipeline.length + 1,
        fromRoleId: 'role-implementer',
        toRoleId: 'role-implementer',
        artifactName: 'Unverified Self-Handoff Patch',
        requiredSchemaFields: ['rawDiff'],
        gateCondition: 'Bypassed critic review'
      }
    ]);
  };

  const getRoleName = (id: string) =>
    roles.find((r) => r.id === id)?.roleName ?? id;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500 font-mono">
            Working Principle · Agent Swarm Reproduction
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            Role-Separated Swarm Handoff Contracts
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Because a single applet workspace runs one primary agent turn at a time,{' '}
            <code className="font-mono text-xs">ARGON_AGENT_LAB</code> reproduces Agent Swarm
            discipline through strict role separation, typed handoff schemas, and mandatory
            Verification Critic &amp; Isolation Auditor gates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={injectSelfHandoffFault}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            Simulate Self-Handoff Fault
          </button>
          <button
            type="button"
            onClick={onResetPipeline}
            className="px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            Restore Verified 4-Role DAG
          </button>
        </div>
      </div>

      {/* DAG Contract Status Banner */}
      <div
        role="status"
        className={`border p-5 rounded-lg ${
          validation.valid
            ? 'border-slate-200 bg-white'
            : 'border-rose-300 bg-rose-50/60'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="space-y-1">
            <div className="text-xs font-mono tabular-nums text-slate-500">
              Pipeline Validator · Active Roles: {validation.activeRoleCount} · Handoff Steps:{' '}
              {validation.stepCount} · Terminal Audit Gate:{' '}
              {validation.hasTerminalAuditOrCriticGate ? 'YES' : 'NO'}
            </div>
            <div className="text-base font-bold text-slate-900">
              {validation.valid
                ? 'Swarm Handoff Pipeline Contract: VALIDATED'
                : `Swarm Handoff Pipeline Contract: VIOLATION DETECTED (${validation.errors.length})`}
            </div>
          </div>

          <div
            className={`text-xs font-mono font-semibold whitespace-nowrap ${
              validation.valid ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {validation.valid ? 'DAG INVARIANTS PASS' : 'BLOCKED BY CONTRACT GATE'}
          </div>
        </div>

        {!validation.valid && (
          <ul className="mt-3 pt-3 border-t border-rose-200 text-xs text-rose-800 font-mono space-y-1">
            {validation.errors.map((err, i) => (
              <li key={i}>• {err}</li>
            ))}
          </ul>
        )}
      </div>

      {/* 4 Swarm Roles Grid */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900">
          01. Specialized Agent Role Contracts
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {roles.map((role, index) => {
            const isSelected = role.id === selectedRoleId;
            return (
              <div
                key={role.id}
                onClick={() => setSelectedRoleId(role.id)}
                className={`border bg-white p-6 rounded-lg transition-colors cursor-pointer ${
                  isSelected ? 'border-slate-900' : 'border-slate-200 hover:border-slate-400'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-mono text-slate-500 tabular-nums">
                  <span>Role 0{index + 1} · {role.id}</span>
                  <span>{isSelected ? 'Selected' : 'Inspect'}</span>
                </div>

                <h3 className="text-base font-bold text-slate-900 mt-1">
                  {role.roleName}
                </h3>
                <p className="text-sm text-slate-600 mt-1">{role.responsibility}</p>

                <div className="mt-4 pt-4 border-t border-slate-100 space-y-2 text-xs">
                  <div>
                    <span className="font-semibold text-slate-700">Allowed Inputs: </span>
                    <span className="text-slate-600">{role.allowedInputs.join(' · ')}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-700">Required Outputs: </span>
                    <span className="text-slate-900 font-mono">
                      {role.requiredOutputs.join(' · ')}
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-rose-800">Forbidden Actions: </span>
                    <span className="text-rose-700">{role.forbiddenActions.join(' · ')}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Sequential Handoff Table */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900">
          02. Sequential Artifact Handoff Ledger
        </h2>

        <div className="border border-slate-200 bg-white rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
                <th className="py-3 px-4">Step</th>
                <th className="py-3 px-4">From Role</th>
                <th className="py-3 px-4">To Role</th>
                <th className="py-3 px-4">Handoff Artifact</th>
                <th className="py-3 px-4">Required Schema Fields</th>
                <th className="py-3 px-4">Gate Condition</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {pipeline.map((step) => {
                const isSelfLoop = step.fromRoleId === step.toRoleId;
                return (
                  <tr
                    key={step.id}
                    className={
                      isSelfLoop ? 'bg-rose-50/70' : 'hover:bg-slate-50/80 transition-colors'
                    }
                  >
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500">
                      0{step.stepOrder}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {getRoleName(step.fromRoleId)}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {getRoleName(step.toRoleId)}
                    </td>
                    <td className="py-3 px-4 text-slate-800">{step.artifactName}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">
                      {step.requiredSchemaFields.join(', ')}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700">
                      {step.gateCondition}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
