import React, { useState } from 'react';
import type { GoalSpec } from '../core/packTypes';
import { evaluateGoalStatus, validateGoalDraft } from '../core/engine';

interface GoalModeSectionProps {
  goals: GoalSpec[];
  onToggleCriterion: (goalId: string, milestoneId: string, criterionId: string) => void;
  onAddGoal: (newGoal: GoalSpec) => void;
}

export function GoalModeSection({
  goals,
  onToggleCriterion,
  onAddGoal
}: GoalModeSectionProps) {
  const [selectedGoalId, setSelectedGoalId] = useState<string>(goals[0]?.id ?? '');
  const [showNewGoalForm, setShowNewGoalForm] = useState(false);

  const [title, setTitle] = useState('');
  const [objective, setObjective] = useState('');
  const [deliverable, setDeliverable] = useState('');
  const [rollbackCheckpoint, setRollbackCheckpoint] = useState('');
  const [criteriaLines, setCriteriaLines] = useState('');
  const [formErrors, setFormErrors] = useState<string[]>([]);

  const activeGoal = goals.find((g) => g.id === selectedGoalId) ?? goals[0];
  const evaluation = activeGoal ? evaluateGoalStatus(activeGoal) : null;

  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateGoalDraft({
      title,
      objective,
      deliverable,
      rollbackCheckpoint,
      criteriaLines
    });

    if (!validation.valid) {
      setFormErrors(validation.errors);
      return;
    }

    const newGoalId = `goal-${Date.now()}`;
    const newGoal: GoalSpec = {
      id: newGoalId,
      title: title.trim(),
      objective: objective.trim(),
      targetDeliverable: deliverable.trim(),
      constraints: [
        'Local deterministic execution only',
        'No external service invocations'
      ],
      milestones: [
        {
          id: `ms-${Date.now()}`,
          index: 1,
          title: 'Primary Verification Milestone',
          deliverable: deliverable.trim(),
          rollbackCheckpoint: rollbackCheckpoint.trim(),
          criteria: validation.parsedCriteria.map((criterion, idx) => ({
            id: `crit-${Date.now()}-${idx}`,
            label: criterion.label,
            verificationCommandOrCheck: criterion.verificationCommandOrCheck,
            passed: false
          }))
        }
      ]
    };

    onAddGoal(newGoal);
    setSelectedGoalId(newGoalId);
    setTitle('');
    setObjective('');
    setDeliverable('');
    setRollbackCheckpoint('');
    setCriteriaLines('');
    setFormErrors([]);
    setShowNewGoalForm(false);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500 font-mono">
            Working Principle · Goal Mode Reproduction
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            Milestone-Gated Objective Engine
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Reproduces Goal Mode through explicit acceptance criteria and rollback checkpoints.
            A milestone gate transitions to <code className="font-mono text-xs">VERIFIED</code>{' '}
            strictly when 100% of its criteria pass. Check descriptions are instructions, not
            automatically executed commands; checkbox state records manual confirmation.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowNewGoalForm((prev) => !prev);
            setFormErrors([]);
          }}
          className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          {showNewGoalForm ? 'Cancel New Goal' : 'Add Goal Specification'}
        </button>
      </div>

      {/* New Goal Form */}
      {showNewGoalForm && (
        <form
          onSubmit={handleCreateGoal}
          aria-label="Create New Goal Specification"
          className="border border-slate-200 bg-white p-6 rounded-lg space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900">
            New Goal Specification Contract
          </h2>

          {formErrors.length > 0 && (
            <div
              role="alert"
              className="p-3 bg-rose-50 border border-rose-200 rounded text-xs text-rose-800 space-y-1"
            >
              <div className="font-semibold">Please resolve the following validation errors:</div>
              <ul className="list-disc pl-4 space-y-0.5">
                {formErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="goal-title-input"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Goal Title
              </label>
              <input
                id="goal-title-input"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Validate Local Contract Schema"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="goal-deliverable-input"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Target Deliverable
              </label>
              <input
                id="goal-deliverable-input"
                type="text"
                value={deliverable}
                onChange={(e) => setDeliverable(e.target.value)}
                placeholder="e.g. Signed-off schema verification report"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="goal-objective-input"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Objective Statement
              </label>
              <textarea
                id="goal-objective-input"
                rows={2}
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                placeholder="Describe the bounded objective and why it is needed..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="goal-rollback-input"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Rollback Checkpoint
              </label>
              <textarea
                id="goal-rollback-input"
                rows={2}
                value={rollbackCheckpoint}
                onChange={(e) => setRollbackCheckpoint(e.target.value)}
                placeholder="Specify how to safely revert if acceptance criteria fail..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="goal-criteria-input"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Acceptance Criterion | Verification Check (one per line)
            </label>
            <textarea
              id="goal-criteria-input"
              rows={3}
              value={criteriaLines}
              onChange={(e) => setCriteriaLines(e.target.value)}
              placeholder={'All required schema fields are present | npx tsx --test src/utils/environmentVerifier.test.ts src/core/engine.test.ts\nThe build exits with code 0 | npm run build'}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
            <p className="mt-1 text-xs text-slate-600">
              Use <code className="font-mono">criterion | verification check</code>. Run the stated
              check yourself before marking it PASS; this application does not execute arbitrary
              shell commands or automatically verify the result.
            </p>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowNewGoalForm(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              Save Goal Contract
            </button>
          </div>
        </form>
      )}

      {/* Goal Selector Tabs */}
      <div
        role="tablist"
        aria-label="Goal Specifications"
        className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit"
      >
        {goals.map((g) => {
          const isSelected = g.id === activeGoal?.id;
          const status = evaluateGoalStatus(g);
          return (
            <button
              key={g.id}
              role="tab"
              aria-selected={isSelected}
              type="button"
              onClick={() => setSelectedGoalId(g.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                isSelected
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {g.title} ({status.completionPercent}%)
            </button>
          );
        })}
      </div>

      {/* Active Goal Details & Milestones */}
      {activeGoal && evaluation && (
        <div className="space-y-6">
          <div className="border border-slate-200 bg-white p-6 rounded-lg space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-mono text-slate-500 tabular-nums">
                  <span>ID: {activeGoal.id}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Status:{' '}
                    <strong
                      className={
                        evaluation.overallStatus === 'GATE_VERIFIED'
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                      }
                    >
                      {evaluation.overallStatus}
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Criteria: {evaluation.passedCriteria}/{evaluation.totalCriteria} (
                    {evaluation.completionPercent}%)
                  </span>
                </div>
                <h2 className="text-xl font-bold text-slate-900 mt-1">{activeGoal.title}</h2>
              </div>

              <div className="text-xs font-mono tabular-nums text-slate-700">
                Verified Milestones: {evaluation.verifiedMilestones} / {evaluation.totalMilestones}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
              <div>
                <div className="text-xs font-semibold text-slate-500">Objective</div>
                <p className="mt-1 text-slate-800">{activeGoal.objective}</p>
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-500">Target Deliverable</div>
                <p className="mt-1 text-slate-800">{activeGoal.targetDeliverable}</p>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <span className="font-semibold text-slate-700">Enforced Constraints:</span>
              {activeGoal.constraints.map((c, idx) => (
                <React.Fragment key={idx}>
                  {idx > 0 && <span aria-hidden="true">·</span>}
                  <span>{c}</span>
                </React.Fragment>
              ))}
            </div>
          </div>

          {/* Milestones List */}
          <div className="space-y-4">
            {activeGoal.milestones.map((ms) => {
              const msStatus = evaluation.milestoneStatuses[ms.id];
              return (
                <div
                  key={ms.id}
                  className="border border-slate-200 bg-white p-6 rounded-lg space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-mono text-slate-500 tabular-nums">
                        Milestone 0{ms.index} · Gate Status:{' '}
                        <span
                          className={
                            msStatus === 'VERIFIED'
                              ? 'text-emerald-700 font-semibold'
                              : 'text-amber-700 font-semibold'
                          }
                        >
                          {msStatus}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900 mt-0.5">{ms.title}</h3>
                    </div>

                    <div className="text-xs text-slate-600">
                      Deliverable: <span className="font-medium text-slate-900">{ms.deliverable}</span>
                    </div>
                  </div>

                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-md">
                    {ms.criteria.map((crit) => (
                      <label
                        key={crit.id}
                        htmlFor={`check-${crit.id}`}
                        className="flex items-start justify-between gap-4 p-3.5 hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <div className="flex items-start gap-3">
                          <input
                            id={`check-${crit.id}`}
                            type="checkbox"
                            checked={crit.passed}
                            onChange={() =>
                              onToggleCriterion(activeGoal.id, ms.id, crit.id)
                            }
                            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                          />
                          <div>
                            <div className="text-sm font-medium text-slate-900">
                              {crit.label}
                            </div>
                            <div className="text-xs font-mono text-slate-500 mt-0.5">
                              Check: {crit.verificationCommandOrCheck}
                            </div>
                          </div>
                        </div>

                        <span
                          className={`text-xs font-mono whitespace-nowrap shrink-0 ${
                            crit.passed ? 'text-emerald-700 font-semibold' : 'text-amber-700'
                          }`}
                        >
                          {crit.passed ? 'PASS' : 'REQUIRED'}
                        </span>
                      </label>
                    ))}
                  </div>

                  <div className="text-xs text-slate-500 font-mono">
                    Rollback Checkpoint: {ms.rollbackCheckpoint}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
