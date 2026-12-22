import { Bell } from 'lucide-react';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { useUiStore } from '@/app/ui-store';
import {
  Banner,
  Button,
  buttonClass,
  cx,
  GLASS_GRADES,
  glassClass,
  PasswordField,
  Segmented,
  SelectField,
  Surface,
  TextField,
  Toggle,
  type GlassGrade,
  type Tone,
} from '@/ds';
import { AscentLadder } from '@/ds/art/AscentLadder';
import { BrandMark } from '@/ds/art/BrandMark';
import { DURATION, EASE_OUT_CURVE } from '@/ds/motion';
import { Nova, NOVA_STATES } from '@/ds/nova/Nova';
import { useBundle } from '@/i18n/bundle';

import ar from './i18n/ar.json';
import en from './i18n/en.json';

/** The gallery's own strings: they travel with this lazy page, not with every first visit. */
const STRINGS = { ar, en };

const ACCENTS = ['gold', 'coral', 'peach', 'emerald', 'rose', 'sky', 'lavender', 'aurora'] as const;
const WORLDS = ['switching', 'processors', 'services', 'databases', 'vb', 'windows', 'reports'] as const;
const ROLES = ['reward', 'energy', 'warmth', 'growth', 'attention', 'signal'] as const;
/** The subject light that sits behind each grade on the material stage. */
const STAGE_LIGHT: Record<GlassGrade, (typeof WORLDS)[number]> = {
  clear: 'switching',
  frosted: 'processors',
  satin: 'services',
  aurora: 'databases',
  solid: 'reports',
};
const TYPE_SCALE = [
  ['display-xl', 61],
  ['display-lg', 49],
  ['display', 39],
  ['headline', 31],
  ['title', 25],
  ['lead', 20],
  ['body', 16],
  ['meta', 13],
] as const;
const TYPE_CLASS: Record<(typeof TYPE_SCALE)[number][0], string> = {
  'display-xl': 'text-display-xl font-bold',
  'display-lg': 'text-display-lg font-bold',
  display: 'text-display font-bold',
  headline: 'text-headline font-semibold',
  title: 'text-title font-semibold',
  lead: 'text-lead',
  body: 'text-body',
  meta: 'text-meta text-ink-muted',
};
const DEPTH = [
  ['rest', 'shadow-rest'],
  ['raised', 'shadow-raised'],
  ['float', 'shadow-float'],
] as const;

/** Paints with a token, through the CSS object model (no style attribute in the markup). */
const paint = (token: string): CSSProperties => ({ backgroundColor: `var(--${token})` });
const ink = (token: string): CSSProperties => ({ color: `var(--${token})` });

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
    <section id={id} aria-labelledby={`${id}-title`} className="mt-16 sm:mt-20">
      <h2 id={`${id}-title`} className="text-headline">
        {title}
      </h2>
      {lead ? <p className="mt-2 max-w-3xl text-ink-muted">{lead}</p> : null}
      <div className="mt-6">{children}</div>
    </section>
  );
}

const BANNERS: readonly [Tone, string][] = [
  ['info', 'bannerInfo'],
  ['success', 'bannerSuccess'],
  ['warning', 'bannerWarning'],
  ['danger', 'bannerDanger'],
];

/** Every component of src/ds in its states, with specimen text only (no data, no requests). */
function Components() {
  const { t } = useTranslation();
  const [view, setView] = useState<'list' | 'grid'>('list');
  const [reminders, setReminders] = useState(true);
  // The loading state on request: a spinner that turned forever would be a state that never ends.
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!saving) return;
    const timer = setTimeout(() => setSaving(false), 1200);
    return () => clearTimeout(timer);
  }, [saving]);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Surface aria-labelledby="ds-buttons" className="flex flex-col gap-5">
        <h3 id="ds-buttons" className="text-title">
          {t('designSystem.buttons')}
        </h3>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" loading={saving} onClick={() => setSaving(true)}>
            {t(saving ? 'designSystem.saving' : 'designSystem.save')}
          </Button>
          <Button type="button" variant="secondary">
            {t('designSystem.open')}
          </Button>
          <Button type="button" variant="ghost">
            {t('designSystem.skip')}
          </Button>
          <Button type="button" variant="danger">
            {t('designSystem.delete')}
          </Button>
          <Button type="button" variant="secondary" size="icon" aria-label={t('designSystem.notifications')}>
            <Bell aria-hidden="true" className="size-5" />
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="secondary" disabled>
            {t('designSystem.unavailable')}
          </Button>
        </div>
      </Surface>

      <Surface aria-labelledby="ds-fields" className="flex flex-col gap-5">
        <h3 id="ds-fields" className="text-title">
          {t('designSystem.fields')}
        </h3>
        <TextField
          label={t('designSystem.groupName')}
          hint={t('designSystem.groupHint')}
          autoComplete="off"
        />
        <TextField
          label={t('designSystem.email')}
          type="email"
          dir="ltr"
          defaultValue="student@"
          error={t('designSystem.emailError')}
          autoComplete="off"
        />
        <PasswordField
          label={t('designSystem.password')}
          showLabel={t('designSystem.showPassword')}
          hideLabel={t('designSystem.hidePassword')}
          autoComplete="off"
        />
        <SelectField label={t('designSystem.subject')} defaultValue="databases">
          {WORLDS.map((world) => (
            <option key={world} value={world}>
              {t(`designSystem.worldNames.${world}`)}
            </option>
          ))}
        </SelectField>
      </Surface>

      <Surface aria-labelledby="ds-choices" className="flex flex-col gap-6">
        <h3 id="ds-choices" className="text-title">
          {t('designSystem.choices')}
        </h3>
        <Segmented
          label={t('designSystem.view')}
          value={view}
          onChange={setView}
          options={[
            { value: 'list', label: t('designSystem.list') },
            { value: 'grid', label: t('designSystem.grid') },
          ]}
        />
        <Toggle
          label={t('designSystem.reminders')}
          hint={t('designSystem.remindersHint')}
          checked={reminders}
          onChange={setReminders}
        />
      </Surface>

      <Surface aria-labelledby="ds-banners" className="flex flex-col gap-3">
        <h3 id="ds-banners" className="text-title">
          {t('designSystem.banners')}
        </h3>
        {BANNERS.map(([tone, key]) => (
          <Banner key={tone} tone={tone} live="off">
            {t(`designSystem.${key}`)}
          </Banner>
        ))}
      </Surface>

      <Surface aria-labelledby="ds-drawings" className="flex flex-col gap-4 lg:col-span-2">
        <h3 id="ds-drawings" className="text-title">
          {t('designSystem.drawings')}
        </h3>
        <div className="grid items-center gap-6 sm:grid-cols-[1fr_auto]">
          <figure className="flex flex-col gap-2">
            <AscentLadder rises={[0.14, 0.32, 0.54, 0.78, 1]} className="w-full max-w-xl" />
            <figcaption className="text-meta text-ink-muted">{t('designSystem.ladder')}</figcaption>
          </figure>
          <figure className="flex flex-col items-center gap-2">
            <BrandMark className="size-16" />
            <figcaption className="max-w-48 text-center text-meta text-ink-muted">
              {t('designSystem.mark')}
            </figcaption>
          </figure>
        </div>
      </Surface>
    </div>
  );
}

/** The easing curve, drawn from the same numbers the motion engine uses. */
function EasingCurve() {
  const [x1, y1, x2, y2] = EASE_OUT_CURVE;
  const at = (x: number, y: number) => `${8 + x * 104} ${112 - y * 96}`;
  return (
    <svg viewBox="0 0 120 120" className="size-32 shrink-0" aria-hidden="true">
      <path
        d={`M${at(0, 0)} L${at(1, 0)} M${at(0, 0)} L${at(0, 1)}`}
        className="stroke-glass-border"
        strokeWidth={1}
      />
      <path
        d={`M${at(0, 0)} C${at(x1, y1)} ${at(x2, y2)} ${at(1, 1)}`}
        fill="none"
        strokeWidth={3}
        strokeLinecap="round"
        className="stroke-accent"
      />
    </svg>
  );
}

export function DesignSystemPage() {
  useBundle(STRINGS);
  const { t } = useTranslation();
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);

  return (
    <main id="main" tabIndex={-1} className="mx-auto w-full max-w-7xl px-4 pt-8 pb-24 outline-none sm:px-8">
      <header className="flex flex-wrap items-center gap-x-8 gap-y-6">
        <Nova state="welcome" size={112} decorative />
        <div className="min-w-0 flex-1 basis-80">
          <h1 className="text-headline sm:text-display xl:text-display-lg">{t('designSystem.title')}</h1>
          <p className="mt-2 max-w-2xl text-lead text-ink-muted">{t('designSystem.lead')}</p>
        </div>
        <Segmented
          label={t('designSystem.theme')}
          value={theme}
          onChange={setTheme}
          options={[
            { value: 'dark', label: t('designSystem.twilight') },
            { value: 'light', label: t('designSystem.day') },
          ]}
        />
      </header>

      <Section id="materials" title={t('designSystem.materials')} lead={t('designSystem.materialsLead')}>
        <ul className="grid gap-x-4 gap-y-10 rounded-[2rem] bg-canvas-deep px-4 pt-12 pb-6 sm:grid-cols-2 sm:p-8 sm:pt-14 lg:grid-cols-5">
          {GLASS_GRADES.map((grade) => (
            <li key={grade} className="relative">
              {/* A subject light at the top corner, half outside the card: sharp beside it, softened through it, never under the text. */}
              <span
                aria-hidden="true"
                className="absolute -top-5 end-5 size-20 rounded-full lg:-top-7 lg:size-28"
                style={paint(`world-${STAGE_LIGHT[grade]}`)}
              />
              <Surface
                grade={grade}
                aria-labelledby={`grade-${grade}`}
                className="flex min-h-56 flex-col justify-end gap-2 lg:min-h-72"
              >
                <h3 id={`grade-${grade}`} className="text-title">
                  {t(`designSystem.grades.${grade}.name`)}
                </h3>
                <p className="text-ink-muted">{t(`designSystem.grades.${grade}.use`)}</p>
              </Surface>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="colour" title={t('designSystem.colour')} lead={t('designSystem.colourLead')}>
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {ACCENTS.map((accent) => (
            <li key={accent} className={cx(glassClass('frosted'), 'overflow-hidden p-0')}>
              <div
                className="flex h-24 items-end p-4 text-title font-semibold text-on-fill"
                style={paint(accent)}
              >
                <span lang="en" dir="ltr">
                  Aa
                </span>
              </div>
              <div className="p-4">
                <p className="font-semibold" style={ink(`${accent}-ink`)}>
                  {t(`designSystem.accents.${accent}`)}
                </p>
                <p className="mt-1 text-meta text-ink-muted">
                  {t('designSystem.fill')} <code dir="ltr">--{accent}</code>
                  <br />
                  {t('designSystem.ink')} <code dir="ltr">--{accent}-ink</code>
                </p>
              </div>
            </li>
          ))}
        </ul>

        <h3 className="mt-12 text-title">{t('designSystem.worlds')}</h3>
        <p className="mt-1 text-ink-muted">{t('designSystem.worldsLead')}</p>
        <ul className="mt-4 grid grid-cols-1 gap-3 xs:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          {WORLDS.map((world) => (
            <li
              key={world}
              className="flex min-h-28 items-end rounded-glass p-4 font-semibold text-on-fill shadow-rest"
              style={paint(`world-${world}`)}
            >
              {t(`designSystem.worldNames.${world}`)}
            </li>
          ))}
        </ul>

        <h3 className="mt-12 text-title">{t('designSystem.roles')}</h3>
        <ul className="mt-4 flex flex-wrap gap-3">
          {ROLES.map((role) => (
            <li
              key={role}
              className={cx(glassClass('clear'), 'flex items-center gap-3 rounded-full px-4 py-2')}
            >
              <span className="size-3 shrink-0 rounded-full" style={paint(role)} aria-hidden="true" />
              <span style={ink(`${role}-ink`)}>{t(`designSystem.roleNames.${role}`)}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="type" title={t('designSystem.type')} lead={t('designSystem.typeLead')}>
        <Surface
          grade="satin"
          aria-label={t('designSystem.type')}
          className="divide-y divide-glass-border p-0 sm:p-0"
        >
          {TYPE_SCALE.map(([name, px]) => (
            <div
              key={name}
              className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-5 py-4 sm:px-7"
            >
              <p className={cx(TYPE_CLASS[name], 'min-w-0')}>{t('designSystem.typeSample')}</p>
              <p className="shrink-0 text-meta text-ink-muted tabular" dir="ltr">
                text-{name} {px}px
              </p>
            </div>
          ))}
        </Surface>
      </Section>

      <Section id="motion" title={t('designSystem.motion')} lead={t('designSystem.motionLead')}>
        <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
          <Surface aria-label={t('designSystem.motion')}>
            <ul className="flex flex-col gap-4">
              {(['micro', 'component', 'screen', 'celebrate'] as const).map((step) => (
                <li key={step} className="grid grid-cols-[4.5rem_1fr] items-center gap-4">
                  <span className="text-meta text-ink-muted tabular" dir="ltr">
                    {DURATION[step]} ms
                  </span>
                  <div>
                    <div
                      className="h-2 rounded-full bg-accent"
                      style={{ width: `${(DURATION[step] / DURATION.celebrate) * 100}%` }}
                    />
                    <p className="mt-1 text-meta">{t(`designSystem.durations.${step}`)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Surface>
          <Surface
            aria-label={t('designSystem.easing')}
            className="flex flex-col items-center justify-center gap-4"
          >
            <EasingCurve />
            <p className="max-w-56 text-center text-meta text-ink-muted">{t('designSystem.easing')}</p>
            <button type="button" className={buttonClass({ variant: 'secondary' })}>
              {t('designSystem.press')}
            </button>
          </Surface>
        </div>
      </Section>

      <Section id="depth" title={t('designSystem.depth')}>
        <ul className="grid gap-6 sm:grid-cols-3">
          {DEPTH.map(([level, shadow]) => (
            <li key={level} className={cx('surface-solid flex min-h-28 items-end p-5', shadow)}>
              {t(`designSystem.depthLevels.${level}`)}
            </li>
          ))}
        </ul>
      </Section>

      <Section id="components" title={t('designSystem.components')} lead={t('designSystem.componentsLead')}>
        <Components />
      </Section>

      <Section id="nova" title={t('designSystem.nova')} lead={t('designSystem.novaLead')}>
        <ul className="grid grid-cols-2 gap-4 xs:grid-cols-3 md:grid-cols-5 xl:grid-cols-7">
          {NOVA_STATES.map((state) => (
            <li
              key={state}
              className={cx(glassClass('frosted'), 'flex flex-col items-center gap-2 p-4 text-center')}
            >
              <Nova state={state} size={88} />
              <span className="text-meta">{t(`designSystem.novaCaptions.${state}`)}</span>
            </li>
          ))}
        </ul>
      </Section>
    </main>
  );
}

export { DesignSystemPage as Component };
