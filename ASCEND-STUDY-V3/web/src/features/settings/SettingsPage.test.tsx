import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet } from 'react-router';
import { describe, expect, it } from 'vitest';

import type { PersonalSettings } from '@/api/queries';
import type { ShellContext } from '@/app/shell-context';
import { apiError, json, renderRoutes, sessionFixture, stubApi } from '@/test/render';

import { SettingsPage } from './SettingsPage';

const SAVED: PersonalSettings = {
  numerals: 'latn',
  timezone: 'Africa/Cairo',
  review_schedule: ['1d', '4d', '7d', '14d', '1M', '2M'],
  daily_goal_minutes: 60,
  study_windows: [{ start: '16:00', end: '18:00' }],
  sleep_start: '23:30',
  sleep_end: '07:00',
  focus_block_minutes: 25,
  break_minutes: 5,
  low_performance_mode: false,
  reduce_motion: 'system',
  draft_storage_consent: false,
  explanation_style: 'egyptian_simple',
};

const session = sessionFixture() as ShellContext['session'];
const routes = [
  {
    element: <Outlet context={{ session } satisfies ShellContext} />,
    children: [{ path: '/settings', Component: SettingsPage }],
  },
];

function settingsApi() {
  return stubApi({
    'GET /api/v1/me/settings': () => json(200, SAVED),
    'PUT /api/v1/me/settings': async (request) => json(200, await request.json()),
  });
}

describe('settings screen', () => {
  it('refuses an out-of-range goal, says the allowed range and moves focus to the field', async () => {
    const api = settingsApi();
    await renderRoutes(routes, '/settings');
    const user = userEvent.setup();
    const goal = await screen.findByLabelText('هدف المذاكرة اليومي بالدقائق');
    await user.clear(goal);
    await user.type(goal, '10');
    await user.click(screen.getByRole('button', { name: 'احفظ الإعدادات' }));

    expect(await screen.findByText('اكتب عددًا صحيحًا من 15 إلى 600.')).toBeInTheDocument();
    await waitFor(() => expect(goal).toHaveFocus());
    expect(goal).toHaveAttribute('aria-invalid', 'true');
    expect(api.sent('PUT', '/api/v1/me/settings')).toHaveLength(0);
  });

  it('saves numbers typed in Arabic digits and keeps what the form does not edit', async () => {
    const api = settingsApi();
    await renderRoutes(routes, '/settings');
    const user = userEvent.setup();
    const goal = await screen.findByLabelText('هدف المذاكرة اليومي بالدقائق');
    await user.clear(goal);
    await user.type(goal, '٩٠');
    await user.click(screen.getByRole('button', { name: 'احفظ الإعدادات' }));

    await waitFor(() => expect(api.sent('PUT', '/api/v1/me/settings')).toHaveLength(1));
    const [put] = api.sent('PUT', '/api/v1/me/settings');
    expect(await put!.json()).toEqual({ ...SAVED, daily_goal_minutes: 90 });
  });

  it('adds a review step, focuses it and refuses to save it empty', async () => {
    const api = settingsApi();
    await renderRoutes(routes, '/settings');
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'أضف درجة' }));

    const added = screen.getByLabelText('عدد الدرجة 7');
    await waitFor(() => expect(added).toHaveFocus());
    await user.click(screen.getByRole('button', { name: 'احفظ الإعدادات' }));
    expect(await screen.findByText('اكتب لكل درجة عددًا صحيحًا من 1 إلى 999.')).toBeInTheDocument();
    expect(api.sent('PUT', '/api/v1/me/settings')).toHaveLength(0);
  });

  it('refuses keeping the current password before sending anything', async () => {
    const api = settingsApi();
    await renderRoutes(routes, '/settings');
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('كلمة المرور الحالية'), 'same-password-123');
    await user.type(screen.getByLabelText('كلمة المرور الجديدة'), 'same-password-123');
    await user.click(screen.getByRole('button', { name: 'غيّر كلمة المرور' }));

    expect(await screen.findByText('اختر كلمة مرور غير الحالية.')).toBeInTheDocument();
    expect(screen.getByLabelText('كلمة المرور الجديدة')).toHaveAttribute('aria-invalid', 'true');
    expect(api.sent('POST', '/api/v1/auth/password')).toHaveLength(0);
  });

  it('puts the API refusal of a new password next to that field', async () => {
    stubApi({
      'GET /api/v1/me/settings': () => json(200, SAVED),
      'POST /api/v1/auth/password': () =>
        apiError(422, 'validation_error', 'بعض البيانات غير صحيحة.', {
          fields: [{ field: 'body.new_password', issue: 'too_weak' }],
        }),
    });
    await renderRoutes(routes, '/settings');
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('كلمة المرور الحالية'), 'old-pass-1234');
    await user.type(screen.getByLabelText('كلمة المرور الجديدة'), 'a-brand-new-passphrase');
    await user.click(screen.getByRole('button', { name: 'غيّر كلمة المرور' }));

    expect(await screen.findByText('اختر كلمة مرور لا تشبه بريدك الإلكتروني.')).toBeInTheDocument();
    expect(screen.queryByText('بعض البيانات غير صحيحة.')).not.toBeInTheDocument();
  });

  it('does not blame the new password for a refusal about something else', async () => {
    stubApi({
      'GET /api/v1/me/settings': () => json(200, SAVED),
      'POST /api/v1/auth/password': () =>
        apiError(422, 'validation_error', 'كلمة المرور الحالية أطول من المسموح.', {
          fields: [{ field: 'body.current_password', issue: 'string_too_long' }],
        }),
    });
    await renderRoutes(routes, '/settings');
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('كلمة المرور الحالية'), 'old-pass-1234');
    await user.type(screen.getByLabelText('كلمة المرور الجديدة'), 'a-brand-new-passphrase');
    await user.click(screen.getByRole('button', { name: 'غيّر كلمة المرور' }));

    expect(await screen.findByText('كلمة المرور الحالية أطول من المسموح.')).toBeInTheDocument();
    expect(screen.queryByText('اختر كلمة مرور لا تشبه بريدك الإلكتروني.')).not.toBeInTheDocument();
  });
});
