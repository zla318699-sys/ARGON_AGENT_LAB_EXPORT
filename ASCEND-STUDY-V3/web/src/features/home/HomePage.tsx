import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { type PersonalSettings, useSettings } from '@/api/queries';
import { useShell } from '@/app/shell-context';
import { useErrorMessage } from '@/app/error-message';
import { useUiStore } from '@/app/ui-store';
import { Banner, Button, buttonClass, Spinner, Surface } from '@/ds';
import { AscentLadder } from '@/ds/art/AscentLadder';
import { formatDuration } from '@/i18n/duration';
import { formatClock, formatDate, greetingFor, hourInZone } from '@/lib/format';
import { isolate } from '@/lib/text';
import { InstallCard } from '@/pwa/InstallCard';

import { DEFAULT_REVIEW_SCHEDULE, dayPlan, type LadderStep, ladderSteps } from './day-plan';
import { DayTimeline } from './DayTimeline';

const AFTER = { d: 'units.afterDays', w: 'units.afterWeeks', M: 'units.afterMonths' } as const;
const deviceZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export function HomePage() {
  const { t } = useTranslation();
  const { session } = useShell();
  const settings = useSettings(session.tenant.id);
  const language = useUiStore((s) => s.language);
  const numerals = useUiStore((s) => s.numerals);
  const [now] = useState(() => new Date());

  const timeZone = settings.data?.timezone ?? deviceZone();
  const greeting = greetingFor(hourInZone(now, timeZone));
  const role = session.role ? t(`roles.${session.role}`) : '';

  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-1">
        <h1 className="text-headline sm:text-display">
          {t(`home.greeting.${greeting}`, { name: isolate(session.user.display_name) })}
        </h1>
        <p className="text-ink-muted">
          {formatDate(now.toISOString(), language, numerals, timeZone, { weekday: 'long' })}
        </p>
      </header>

      {/* Two columns that stack on their own, so a short card never stretches to its neighbour's
          height. Phones read them in order: today's plan, subjects, the ladder, then the account. */}
      <div className="grid items-start gap-x-10 gap-y-12 lg:grid-cols-12">
        <div className="flex flex-col gap-12 lg:col-span-7">
          <Surface aria-labelledby="plan-title" className="flex flex-col gap-5">
            <h2 id="plan-title" className="text-title font-semibold">
              {t('home.planTitle')}
            </h2>
            <PlanBody query={settings} />
          </Surface>

          <section aria-labelledby="subjects-title" className="flex flex-col gap-4">
            <h2 id="subjects-title" className="text-title font-semibold">
              {t('home.subjectsTitle')}
            </h2>
            <p className="rounded-glass border border-dashed border-control-border px-6 py-10 text-ink-muted">
              {t('home.subjectsEmpty')}
            </p>
          </section>
        </div>

        {/* lg:pt-7 lines the ladder heading up with the plan heading inside its card. */}
        <div className="flex flex-col gap-12 lg:col-span-5 lg:pt-7">
          <section aria-labelledby="ladder-title" className="flex flex-col gap-5">
            <h2 id="ladder-title" className="text-title font-semibold">
              {t('home.ladderTitle')}
            </h2>
            <p className="text-ink-muted">{t('home.ladderLead')}</p>
            {settings.data ? (
              <Ladder steps={ladderSteps(settings.data.review_schedule ?? DEFAULT_REVIEW_SCHEDULE)} />
            ) : null}
          </section>

          <section aria-labelledby="account-title" className="flex flex-col gap-4">
            <h2 id="account-title" className="text-title font-semibold">
              {t('home.accountTitle')}
            </h2>
            <p>{t('home.roleIn', { role, tenant: isolate(session.tenant.name) })}</p>
            {session.absolute_expires_at ? (
              <p className="text-ink-muted">
                {t('home.sessionEnds', {
                  date: formatDate(session.absolute_expires_at, language, numerals, timeZone),
                })}
              </p>
            ) : null}
            <InstallCard placement="home" />
          </section>
        </div>
      </div>
    </div>
  );
}

function PlanBody({ query }: { query: ReturnType<typeof useSettings> }) {
  const { t } = useTranslation();
  const describe = useErrorMessage();
  if (query.data) return <Plan settings={query.data} />;
  if (query.error) {
    return (
      <Banner
        tone="danger"
        action={
          <Button variant="ghost" onClick={() => void query.refetch()}>
            {t('system.retry')}
          </Button>
        }
      >
        {describe(query.error)}
      </Banner>
    );
  }
  return <Spinner className="size-6 text-accent" />;
}

function Plan({ settings }: { settings: PersonalSettings }) {
  const { t } = useTranslation();
  const language = useUiStore((s) => s.language);
  const numerals = useUiStore((s) => s.numerals);
  const focus = settings.focus_block_minutes;
  const rest = settings.break_minutes;
  const plan = dayPlan(settings);
  const minutes = (count: number) => t('units.minutes', { count });

  return (
    <>
      <p className="text-lead">
        {t('home.planGoal', { goal: formatDuration(t, settings.daily_goal_minutes) })}
      </p>
      <DayTimeline blocks={plan.blocks} focus={focus} rest={rest} />
      <p>
        {plan.blocks > 1
          ? t('home.planBlocks', {
              blocks: t('units.sessions', { count: plan.blocks }),
              focus: minutes(focus),
              rest: minutes(rest),
            })
          : t('home.planSingle', { focus: minutes(focus) })}
      </p>
      <p className="text-ink-muted">
        {t('home.planTotal', { total: formatDuration(t, plan.totalMinutes) })}{' '}
        {t('home.planBedtime', { time: formatClock(settings.sleep_start, language, numerals) })}
      </p>
      <Link to="/settings" className={buttonClass({ variant: 'secondary', className: 'self-start' })}>
        {t('home.planEdit')}
      </Link>
    </>
  );
}

function Ladder({ steps }: { steps: LadderStep[] }) {
  const { t } = useTranslation();
  return (
    <>
      <AscentLadder rises={steps.map((step) => step.rise)} className="max-w-md" />
      <ol className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {steps.map((step, index) => (
          <li key={step.interval} className="text-body">
            {t('home.ladderStep', { step: index + 1, when: t(AFTER[step.unit], { count: step.amount }) })}
          </li>
        ))}
      </ol>
    </>
  );
}

export { HomePage as Component };
