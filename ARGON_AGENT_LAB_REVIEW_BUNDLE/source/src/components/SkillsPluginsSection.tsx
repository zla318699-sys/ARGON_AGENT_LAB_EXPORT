import { useState } from 'react';
import type { PluginContract, SkillProtocol } from '../core/packTypes';
import { validatePluginManifest } from '../core/engine';

interface SkillsPluginsSectionProps {
  skills: SkillProtocol[];
  plugins: PluginContract[];
}

export function SkillsPluginsSection({
  skills,
  plugins
}: SkillsPluginsSectionProps) {
  const [filterMode, setFilterMode] = useState<'all' | 'skills' | 'plugins'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const q = searchQuery.trim().toLowerCase();

  const filteredSkills =
    filterMode === 'plugins'
      ? []
      : skills.filter(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            s.scope.toLowerCase().includes(q) ||
            s.triggerCondition.toLowerCase().includes(q)
        );

  const filteredPlugins =
    filterMode === 'skills'
      ? []
      : plugins.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.purpose.toLowerCase().includes(q)
        );

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500 font-mono">
            Working Principles · Skills &amp; Local Plugin Contracts
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            Skills &amp; Deterministic Plugin Registry
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Skills define structured domain instructions and verification checklists. Plugins
            define local, deterministic input/output contracts with{' '}
            <code className="font-mono text-xs">externalNetworkCalls: false</code>. Neither are
            claimed as auto-installed native platform features.
          </p>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div
          role="group"
          aria-label="Filter Contract Type"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit"
        >
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              filterMode === 'all'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Contracts ({skills.length + plugins.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('skills')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              filterMode === 'skills'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Skill Protocols ({skills.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('plugins')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              filterMode === 'plugins'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Plugin Manifests ({plugins.length})
          </button>
        </div>

        <div className="w-full sm:w-72">
          <label htmlFor="contract-search" className="sr-only">
            Search skills and plugins
          </label>
          <input
            id="contract-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, scope, or purpose..."
            className="w-full px-3 py-1.5 text-sm border border-slate-300 bg-white rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
      </div>

      {/* Empty Search State */}
      {filteredSkills.length === 0 && filteredPlugins.length === 0 && (
        <div className="border border-slate-200 bg-white p-8 rounded-lg text-center space-y-3">
          <div className="text-base font-semibold text-slate-900">
            No matching Skill or Plugin contracts found
          </div>
          <p className="text-sm text-slate-600">
            No contracts matched &ldquo;{searchQuery}&rdquo;. Reset your search filter to inspect the
            full registry.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setFilterMode('all');
            }}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors"
          >
            Reset Filter
          </button>
        </div>
      )}

      {/* Skills Section */}
      {filteredSkills.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900">
            01. Skill Protocols ({filteredSkills.length})
          </h2>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {filteredSkills.map((skill) => (
              <div
                key={skill.id}
                className="border border-slate-200 bg-white p-6 rounded-lg flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="text-xs font-mono text-slate-500">
                    Skill Protocol · {skill.id}
                  </div>
                  <h3 className="text-base font-bold text-slate-900 font-mono">
                    {skill.name}
                  </h3>
                  <p className="text-xs text-slate-600">
                    <strong className="text-slate-800">Trigger:</strong> {skill.triggerCondition}
                  </p>
                  <p className="text-xs text-slate-600">
                    <strong className="text-slate-800">Scope:</strong> {skill.scope}
                  </p>

                  <div className="pt-2 border-t border-slate-100">
                    <div className="text-xs font-semibold text-slate-800 mb-1">Guardrails</div>
                    <ul className="space-y-1 text-xs text-slate-600">
                      {skill.guardrails.map((g, i) => (
                        <li key={i}>• {g}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200">
                  <div className="text-xs font-semibold text-slate-800 mb-1">
                    Verification Checklist
                  </div>
                  <ul className="space-y-1 text-xs font-mono text-emerald-800">
                    {skill.verificationChecklist.map((c, i) => (
                      <li key={i}>[x] {c}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Plugins Section */}
      {filteredPlugins.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900">
            02. Local Deterministic Plugin Contracts ({filteredPlugins.length})
          </h2>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {filteredPlugins.map((plugin) => {
              const check = validatePluginManifest(plugin);
              return (
                <div
                  key={plugin.id}
                  className="border border-slate-200 bg-white p-6 rounded-lg flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs font-mono text-slate-500">
                      <span>{plugin.isolationMode}</span>
                      <span className={check.valid ? 'text-emerald-700 font-semibold' : 'text-rose-700'}>
                        {check.valid ? 'SCHEMA VALID' : 'INVALID'}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-slate-900 font-mono">
                      {plugin.name}
                    </h3>
                    <p className="text-sm text-slate-600">{plugin.purpose}</p>

                    <div className="pt-2 border-t border-slate-100 space-y-2 text-xs font-mono">
                      <div>
                        <div className="text-slate-500">Input Schema:</div>
                        {Object.entries(plugin.inputSchema).map(([k, v]) => (
                          <div key={k} className="text-slate-800">
                            {k}: {v}
                          </div>
                        ))}
                      </div>
                      <div>
                        <div className="text-slate-500">Output Schema:</div>
                        {Object.entries(plugin.outputSchema).map(([k, v]) => (
                          <div key={k} className="text-slate-800">
                            {k}: {v}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-200 space-y-1 text-xs">
                    <div className="font-mono text-slate-700">
                      externalNetworkCalls: {String(plugin.externalNetworkCalls)}
                    </div>
                    <div className="text-slate-500">
                      {plugin.safetyInvariants.join(' · ')}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
