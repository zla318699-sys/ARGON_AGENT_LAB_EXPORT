import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import { type FormEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { ApiError } from '@/api/errors';
import {
  type PersonalSettings,
  useChangePassword,
  useSaveSettings,
  useSettings,
  useUpdateProfile,
} from '@/api/queries';
import { useShell } from '@/app/shell-context';
import { useErrorMessage } from '@/app/error-message';
import { type Language, type Theme, useUiStore } from '@/app/ui-store';
import {
  Banner,
  Button,
  cx,
  inputClass,
  PasswordField,
  Segmented,
  SelectField,
  Spinner,
  TextField,
  Toggle,
} from '@/ds';
import {
  type NewPasswordProblem,
  newPasswordProblem,
  PASSWORD_MAX,
  PASSWORD_MIN,
  PROBLEM_MESSAGES,
  rejectedNewPassword,
} from '@/features/auth/password-rules';
import { DEFAULT_REVIEW_SCHEDULE, type IntervalUnit } from '@/features/home/day-plan';
import { isolate } from '@/lib/text';
import { InstallCard } from '@/pwa/InstallCard';

import {
  type DraftErrors,
  draftFrom,
  type FieldError,
  LIMITS,
  MAX_STEPS,
  type SettingsDraft,
  settingsFrom,
  type StepDraft,
  stepsFrom,
} from './settings-form';

const NAME_MAX = 120;
const UNITS: readonly { value: IntervalUnit; key: string }[] = [
  { value: 'd', key: 'settings.unitDays' },
  { value: 'w', key: 'settings.unitWeeks' },
  { value: 'M', key: 'settings.unitMonths' },
];

/** Every IANA zone the browser knows, always including the one already saved. */
function timeZones(current: string): string[] {
  const zones = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
  return zones.includes(current) ? zones : [current, ...zones];
}

function Section({
  id,
  title,
  lead,
  children,
}: {
  id: string;
  title: string;
  lead?: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-6 border-t border-glass-border pt-8">
      <div className="flex flex-col gap-1">
        <h2 id={id} className="text-title font-semibold">
          {title}
        </h2>
        {lead ? <p className="text-ink-muted">{lead}</p> : null}
      </div>
      {children}
    </section>
  );
}

export function SettingsPage() {
  const { t } = useTranslation();
  const { session } = useShell();
  const settings = useSettings(session.tenant.id);
  const describe = useErrorMessage();

  return (
    <div className="flex max-w-3xl flex-col gap-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-headline">{t('settings.title')}</h1>
        <p className="text-ink-muted">{t('settings.lead')}</p>
      </header>

      <DeviceSection />

      {settings.data ? (
        <AccountSettingsForm
          key={session.tenant.id}
          settings={settings.data}
          tenantName={session.tenant.name}
        />
      ) : settings.error ? (
        <Banner
          tone="danger"
          action={
            <Button variant="ghost" onClick={() => void settings.refetch()}>
              {t('system.retry')}
            </Button>
          }
        >
          {describe(settings.error)}
        </Banner>
      ) : (
        <Spinner className="size-6 text-accent" />
      )}

      <Section id="profile-title" title={t('settings.profile')}>
        <ProfileForm name={session.user.display_name} />
      </Section>

      <Section id="password-title" title={t('settings.security')}>
        <PasswordForm email={session.user.email} />
      </Section>

      <Section id="install-title" title={t('settings.install')}>
        <InstallCard placement="settings" />
      </Section>
    </div>
  );
}

function DeviceSection() {
  const { t } = useTranslation();
  const theme = useUiStore((s) => s.theme);
  const language = useUiStore((s) => s.language);
  const setTheme = useUiStore((s) => s.setTheme);
  const setLanguage = useUiStore((s) => s.setLanguage);
  return (
    <Section id="device-title" title={t('settings.device')} lead={t('settings.deviceLead')}>
      <Segmented<Theme>
        label={t('settings.theme')}
        value={theme}
        onChange={setTheme}
        options={[
          { value: 'dark', label: t('settings.themeDark') },
          { value: 'light', label: t('settings.themeLight') },
        ]}
      />
      <Segmented<Language>
        label={t('settings.language')}
        value={language}
        onChange={setLanguage}
        options={[
          { value: 'ar', label: t('settings.arabic'), lang: 'ar' },
          { value: 'en', label: t('settings.english'), lang: 'en' },
        ]}
      />
    </Section>
  );
}

function AccountSettingsForm({ settings, tenantName }: { settings: PersonalSettings; tenantName: string }) {
  const { t } = useTranslation();
  const describe = useErrorMessage();
  const save = useSaveSettings(useShell().session.tenant.id);
  const [draft, setDraft] = useState<SettingsDraft>(() => draftFrom(settings));
  const [errors, setErrors] = useState<DraftErrors>({});
  const [attempt, setAttempt] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const zones = useMemo(() => timeZones(draft.timezone), [draft.timezone]);

  // After a refused save, take the keyboard to the first field that needs fixing.
  useEffect(() => {
    if (attempt > 0) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [attempt]);

  const set = <K extends keyof SettingsDraft>(key: K, value: SettingsDraft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));
  const message = (error: FieldError | undefined) => (error ? t(error.key, error.values ?? {}) : undefined);
  const range = (field: keyof typeof LIMITS) => LIMITS[field];

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = settingsFrom(draft, settings);
    if (result.errors) {
      setErrors(result.errors);
      setAttempt((n) => n + 1);
      return;
    }
    setErrors({});
    save.mutate(result.value, { onSuccess: () => toast.success(t('settings.saved')) });
  }

  const invalid = Object.keys(errors).length > 0;

  return (
    <form ref={formRef} noValidate onSubmit={submit} className="flex flex-col gap-10">
      <Section
        id="display-title"
        title={t('settings.display')}
        lead={t('settings.accountLead', { tenant: isolate(tenantName) })}
      >
        <Segmented
          label={t('settings.numerals')}
          value={draft.numerals}
          onChange={(value) => set('numerals', value)}
          options={[
            { value: 'latn', label: t('settings.numeralsLatn') },
            { value: 'arab', label: t('settings.numeralsArab') },
          ]}
        />
        <Segmented
          label={t('settings.motion')}
          value={draft.reduce_motion}
          onChange={(value) => set('reduce_motion', value)}
          options={[
            { value: 'system', label: t('settings.motionSystem') },
            { value: 'on', label: t('settings.motionReduce') },
            { value: 'off', label: t('settings.motionFull') },
          ]}
        />
        <Toggle
          label={t('settings.lowPerformance')}
          hint={t('settings.lowPerformanceHint')}
          checked={draft.low_performance_mode}
          onChange={(value) => set('low_performance_mode', value)}
        />
      </Section>

      <Section id="study-title" title={t('settings.study')}>
        <div className="grid gap-6 sm:grid-cols-3">
          <TextField
            label={t('settings.dailyGoal')}
            hint={t('settings.dailyGoalHint', range('daily_goal_minutes'))}
            error={message(errors.daily_goal_minutes)}
            inputMode="numeric"
            value={draft.daily_goal_minutes}
            onChange={(e) => set('daily_goal_minutes', e.target.value)}
          />
          <TextField
            label={t('settings.focusBlock')}
            hint={t('settings.focusBlockHint', range('focus_block_minutes'))}
            error={message(errors.focus_block_minutes)}
            inputMode="numeric"
            value={draft.focus_block_minutes}
            onChange={(e) => set('focus_block_minutes', e.target.value)}
          />
          <TextField
            label={t('settings.breakLength')}
            hint={t('settings.breakLengthHint', range('break_minutes'))}
            error={message(errors.break_minutes)}
            inputMode="numeric"
            value={draft.break_minutes}
            onChange={(e) => set('break_minutes', e.target.value)}
          />
        </div>
        <div className="grid gap-6 sm:grid-cols-2">
          <TextField
            label={t('settings.sleepStart')}
            hint={t('settings.sleepHint')}
            error={message(errors.sleep_start)}
            type="time"
            value={draft.sleep_start}
            onChange={(e) => set('sleep_start', e.target.value)}
          />
          <TextField
            label={t('settings.sleepEnd')}
            error={message(errors.sleep_end)}
            type="time"
            value={draft.sleep_end}
            onChange={(e) => set('sleep_end', e.target.value)}
          />
        </div>
        <SelectField
          label={t('settings.timezone')}
          hint={t('settings.timezoneHint')}
          error={message(errors.timezone)}
          value={draft.timezone}
          onChange={(e) => set('timezone', e.target.value)}
        >
          {zones.map((zone) => (
            <option key={zone} value={zone}>
              {zone}
            </option>
          ))}
        </SelectField>
        <Segmented
          label={t('settings.explanationStyle')}
          hint={t('settings.explanationStyleHint')}
          value={draft.explanation_style}
          onChange={(value) => set('explanation_style', value)}
          options={[
            { value: 'egyptian_simple', label: t('settings.styleEgyptian') },
            { value: 'formal', label: t('settings.styleFormal') },
          ]}
        />
      </Section>

      <Section
        id="schedule-title"
        title={t('settings.reviewSchedule')}
        lead={t('settings.reviewScheduleHint')}
      >
        <ScheduleEditor steps={draft.steps} error={errors.steps} onChange={(steps) => set('steps', steps)} />
      </Section>

      <Section id="privacy-title" title={t('settings.privacy')}>
        <Toggle
          label={t('settings.draftConsent')}
          hint={t('settings.draftConsentHint')}
          checked={draft.draft_storage_consent}
          onChange={(value) => set('draft_storage_consent', value)}
        />
      </Section>

      <div className="flex flex-col gap-4 border-t border-glass-border pt-8">
        {invalid ? (
          <Banner tone="danger" live="assertive">
            {t('settings.formInvalid')}
          </Banner>
        ) : null}
        {save.error ? (
          <Banner tone="danger" live="assertive">
            {describe(save.error)}
          </Banner>
        ) : null}
        <Button type="submit" size="lg" loading={save.isPending} className="self-start">
          {save.isPending ? t('settings.saving') : t('settings.save')}
        </Button>
      </div>
    </form>
  );
}

function ScheduleEditor({
  steps,
  error,
  onChange,
}: {
  steps: StepDraft[];
  error: FieldError | undefined;
  onChange: (steps: StepDraft[]) => void;
}) {
  const { t } = useTranslation();
  const lastAmount = useRef<HTMLInputElement>(null);
  const [added, setAdded] = useState(0);

  useEffect(() => {
    if (added > 0) lastAmount.current?.focus();
  }, [added]);

  const update = (index: number, change: Partial<StepDraft>) =>
    onChange(steps.map((step, i) => (i === index ? { ...step, ...change } : step)));

  return (
    <div className="flex flex-col gap-4">
      {/* One grid for all rows (each row is a subgrid), so the fields line up from row to row and
          shrink to fit a 360 px phone instead of pushing the remove button onto a line of its own. */}
      <ol className="grid grid-cols-[max-content_minmax(0,5rem)_minmax(0,8rem)_2.75rem] justify-start gap-x-2 gap-y-3 sm:gap-x-3">
        {steps.map((step, index) => {
          const number = index + 1;
          const wrong = error?.index === index;
          return (
            <li key={index} className="col-span-full grid grid-cols-subgrid items-center">
              <span className="text-ink-muted">{t('settings.scheduleStep', { step: number })}</span>
              <input
                ref={index === steps.length - 1 ? lastAmount : undefined}
                aria-label={t('settings.scheduleAmount', { step: number })}
                aria-invalid={wrong || undefined}
                aria-describedby={wrong ? 'schedule-error' : undefined}
                inputMode="numeric"
                value={step.amount}
                onChange={(e) => update(index, { amount: e.target.value })}
                className={cx(inputClass, 'w-full min-w-0 text-center')}
              />
              <select
                aria-label={t('settings.scheduleUnit', { step: number })}
                value={step.unit}
                onChange={(e) => update(index, { unit: e.target.value as IntervalUnit })}
                className={cx(inputClass, 'w-full min-w-0 appearance-auto pe-3')}
              >
                {UNITS.map((unit) => (
                  <option key={unit.value} value={unit.value}>
                    {t(unit.key)}
                  </option>
                ))}
              </select>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t('settings.removeStep', { step: number })}
                disabled={steps.length <= 1}
                onClick={() => onChange(steps.filter((_, i) => i !== index))}
              >
                <Trash2 className="size-5" aria-hidden />
              </Button>
            </li>
          );
        })}
      </ol>
      {error ? (
        <p id="schedule-error" className="text-meta font-medium text-danger">
          {t(error.key, error.values ?? {})}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button
          variant="secondary"
          icon={<Plus className="size-5" aria-hidden />}
          disabled={steps.length >= MAX_STEPS}
          onClick={() => {
            onChange([...steps, { amount: '', unit: steps.at(-1)?.unit ?? 'd' }]);
            setAdded((n) => n + 1);
          }}
        >
          {t('settings.addStep')}
        </Button>
        <Button
          variant="ghost"
          icon={<RotateCcw className="size-5" aria-hidden />}
          onClick={() => onChange(stepsFrom(DEFAULT_REVIEW_SCHEDULE))}
        >
          {t('settings.resetSchedule')}
        </Button>
      </div>
    </div>
  );
}

function ProfileForm({ name }: { name: string }) {
  const { t } = useTranslation();
  const describe = useErrorMessage();
  const update = useUpdateProfile();
  const [value, setValue] = useState(name);
  const [error, setError] = useState<string>();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = value.trim();
    if (trimmed.length < 1 || trimmed.length > NAME_MAX) {
      setError(t('settings.invalidName', { max: NAME_MAX }));
      return;
    }
    setError(undefined);
    update.mutate(trimmed, { onSuccess: () => toast.success(t('settings.profileSaved')) });
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      {update.error ? (
        <Banner tone="danger" live="assertive">
          {describe(update.error)}
        </Banner>
      ) : null}
      <TextField
        label={t('settings.displayName')}
        hint={t('settings.displayNameHint')}
        error={error}
        name="display_name"
        autoComplete="name"
        dir="auto"
        maxLength={NAME_MAX}
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <Button type="submit" variant="secondary" loading={update.isPending} className="self-start">
        {t('settings.saveProfile')}
      </Button>
    </form>
  );
}

function PasswordForm({ email }: { email: string }) {
  const { t } = useTranslation();
  const describe = useErrorMessage();
  const change = useChangePassword();
  const formRef = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<{ current?: string; next?: string }>({});

  const problemText = (problem: NewPasswordProblem) =>
    t(PROBLEM_MESSAGES[problem], { min: PASSWORD_MIN, max: PASSWORD_MAX });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const current = String(form.get('current_password') ?? '');
    const next = String(form.get('new_password') ?? '');
    const found: { current?: string; next?: string } = {};
    if (!current) found.current = t('auth.passwordRequired');
    const problem = newPasswordProblem({ current, next, email });
    if (problem) found.next = problemText(problem);
    setErrors(found);
    if (found.current || found.next) return;
    change.mutate(
      { current_password: current, new_password: next },
      {
        onSuccess: () => {
          formRef.current?.reset();
          toast.success(t('settings.passwordChanged'));
        },
        onError: (error) => {
          const rejected = rejectedNewPassword(error);
          if (rejected) setErrors({ next: problemText(rejected) });
          else if (error instanceof ApiError && error.code === 'invalid_credentials')
            setErrors({ current: t('settings.currentPasswordWrong') });
        },
      },
    );
  }

  const handled =
    rejectedNewPassword(change.error) !== null ||
    (change.error instanceof ApiError && change.error.code === 'invalid_credentials');

  return (
    <form ref={formRef} noValidate onSubmit={submit} className="flex flex-col gap-5">
      {change.error && !handled ? (
        <Banner tone="danger" live="assertive">
          {describe(change.error)}
        </Banner>
      ) : null}
      {/* Lets password managers file the new password under the right account. */}
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      <PasswordField
        label={t('settings.currentPassword')}
        name="current_password"
        autoComplete="current-password"
        showLabel={t('auth.showPassword')}
        hideLabel={t('auth.hidePassword')}
        error={errors.current}
      />
      <PasswordField
        label={t('settings.newPassword')}
        hint={t('settings.newPasswordHint', { min: PASSWORD_MIN })}
        name="new_password"
        autoComplete="new-password"
        showLabel={t('auth.showPassword')}
        hideLabel={t('auth.hidePassword')}
        error={errors.next}
      />
      <Button type="submit" variant="secondary" loading={change.isPending} className="self-start">
        {t('settings.changePassword')}
      </Button>
    </form>
  );
}

export { SettingsPage as Component };
