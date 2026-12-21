import { test as setup } from '@playwright/test';

import { accounts, greeting, signIn, statePath } from './support';

setup('sign the demo student in once for the screens that only need a session', async ({ page }) => {
  await signIn(page, accounts.student.email);
  await greeting(page, accounts.student.name).waitFor();
  await page.context().storageState({ path: statePath('student') });
});
