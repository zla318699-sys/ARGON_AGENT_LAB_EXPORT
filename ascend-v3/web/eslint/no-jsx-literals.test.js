// @vitest-environment node
import { RuleTester } from 'eslint';
import { describe, it } from 'vitest';

import rule from './no-jsx-literals.js';

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const tester = new RuleTester({
  languageOptions: { ecmaVersion: 'latest', sourceType: 'module', parserOptions: { ecmaFeatures: { jsx: true } } },
});

tester.run('no-jsx-literals', rule, {
  valid: [
    "<p>{t('x')}</p>;",
    '<p>   </p>;',
    "<p>\n  {t('x')}\n</p>;",
    "<p>{' '}</p>;",
    "<button aria-label={t('close')} />;",
    '<input type="text" />;',
    '<div className="card" dir="rtl" />;',
  ],
  invalid: [
    { code: '<p>مرحبا</p>;', errors: [{ messageId: 'text' }] },
    { code: '<p>Hello</p>;', errors: [{ messageId: 'text' }] },
    { code: '<>Hello</>;', errors: [{ messageId: 'text' }] },
    { code: "<p>{'Hello'}</p>;", errors: [{ messageId: 'text' }] },
    { code: '<p>{`مرحبا`}</p>;', errors: [{ messageId: 'text' }] },
    { code: '<button aria-label="close" />;', errors: [{ messageId: 'attribute', data: { name: 'aria-label' } }] },
    { code: "<img alt={'photo'} />;", errors: [{ messageId: 'attribute', data: { name: 'alt' } }] },
    { code: '<input placeholder={`name`} />;', errors: [{ messageId: 'attribute', data: { name: 'placeholder' } }] },
    { code: '<abbr title="x">{t(\'y\')}</abbr>;', errors: [{ messageId: 'attribute', data: { name: 'title' } }] },
  ],
});
