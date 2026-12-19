import { useCallback, useEffect, useState } from 'react';
import { api, type Dashboard, type User } from '../api/client';
import { Badge, Button, GlassCard, Notice, Skeleton } from '../ds';
import { useI18n } from '../i18n/I18nProvider';
import { InstallCard } from './InstallCard';

type Load = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: Dashboard };

export function HomeScreen({ user }: { user: User }) {
  const { t, formatDate } = useI18n();
  const [load, setLoad] = useState<Load>({ status: 'loading' });

  const fetchDashboard = useCallback(() => {
    setLoad({ status: 'loading' });
    api
      .dashboard()
      .then((data) => setLoad({ status: 'ready', data }))
      .catch(() => setLoad({ status: 'error' }));
  }, []);

  useEffect(fetchDashboard, [fetchDashboard]);

  return (
    <div className="screen-enter grid gap-4 md:grid-cols-6">
      <header className="flex flex-col gap-1 md:col-span-6">
        <p className="min-h-[1.7em] text-sm text-ink-muted">{load.status === 'ready' ? formatDate(load.data.date) : ''}</p>
        <h1 className="text-3xl font-bold">
          {t('home.greeting', { name: '' })}
          <bdi>{user.displayName}</bdi>
        </h1>
      </header>

      <GlassCard aria-labelledby="today-title" className="md:col-span-4">
        <TodayTasks load={load} onRetry={fetchDashboard} />
      </GlassCard>

      <div className="md:col-span-2">
        <InstallCard />
      </div>

      <GlassCard aria-labelledby="subjects-title" className="md:col-span-6">
        <h2 id="subjects-title" className="mb-3 text-lg font-semibold">
          {t('home.subjects')}
        </h2>
        {load.status === 'ready' ? (
          <ul className="grid grid-cols-2 gap-2 @md:grid-cols-4 @3xl:grid-cols-7">
            {load.data.subjects.map((s) => (
              <li key={s.id} className="rounded-[var(--radius-control)] border border-glass-border bg-glass px-3 py-3 text-sm font-medium" dir="auto">
                {s.title}
              </li>
            ))}
          </ul>
        ) : (
          <div className="grid grid-cols-2 gap-2 @md:grid-cols-4 @3xl:grid-cols-7">
            {Array.from({ length: 7 }, (_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        )}
      </GlassCard>
    </div>
  );
}

function TodayTasks({ load, onRetry }: { load: Load; onRetry: () => void }) {
  const { t } = useI18n();
  const title = (
    <h2 id="today-title" className="text-lg font-semibold">
      {t('home.today')}
    </h2>
  );

  if (load.status === 'loading') {
    return (
      <div aria-busy="true" aria-label={t('loading')} className="flex flex-col gap-3">
        {title}
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-16" />
        ))}
      </div>
    );
  }
  if (load.status === 'error') {
    return (
      <div className="flex flex-col gap-3">
        {title}
        <Notice tone="danger">{t('error.generic')}</Notice>
        <Button variant="quiet" onClick={onRetry} className="self-start">
          {t('action.retry')}
        </Button>
      </div>
    );
  }

  const { tasks, date } = load.data;
  const done = tasks.filter((x) => x.done).length;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        {title}
        {tasks.length > 0 && <span className="text-sm text-ink-muted">{t('home.todayCount', { count: done, total: tasks.length })}</span>}
      </div>
      {tasks.length === 0 ? (
        <p className="text-ink-muted">{t('home.empty')}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {tasks.map((task) => (
            <li key={task.id} className="flex items-center gap-3 rounded-[var(--radius-control)] border border-glass-border bg-glass px-4 py-3">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={task.kind === 'study' ? 'accent' : 'secondary'}>{t(`task.${task.kind}`)}</Badge>
                  {task.dueOn < date && <Badge tone="danger">{t('home.overdue')}</Badge>}
                  {task.subject && (
                    <span className="text-xs text-ink-muted" dir="auto">
                      {task.subject}
                    </span>
                  )}
                </div>
                <p className="font-medium" dir="auto">
                  {task.title}
                </p>
              </div>
              <span className="shrink-0 text-sm text-ink-muted">{t('home.minutes', { minutes: task.minutes })}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
