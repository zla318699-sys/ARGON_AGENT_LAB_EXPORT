// Every string a person sees comes from i18n (build prompt, section 10: no text written inside components).
// Flags visible JSX text, string-only JSX expressions, and string literals in user-visible attributes.

const VISIBLE_ATTRIBUTES = new Set(['aria-label', 'title', 'alt', 'placeholder']);

function isVisibleString(node) {
  if (node.type === 'Literal') return typeof node.value === 'string' && node.value.trim() !== '';
  if (node.type === 'TemplateLiteral') {
    return node.expressions.length === 0 && node.quasis.some((quasi) => (quasi.value.cooked ?? '').trim() !== '');
  }
  return false;
}

/** @type {import('eslint').Rule.RuleModule} */
const rule = {
  meta: {
    type: 'problem',
    docs: { description: 'Require user-visible text to come from i18n, not from JSX literals.' },
    messages: {
      text: 'Visible text must come from i18n (t(...)), not a literal in JSX.',
      attribute: 'The {{name}} attribute must come from i18n (t(...)), not a string literal.',
    },
    schema: [],
  },
  create(context) {
    return {
      JSXText(node) {
        if (node.value.trim() !== '') context.report({ node, messageId: 'text' });
      },
      JSXExpressionContainer(node) {
        const parent = node.parent.type;
        if ((parent === 'JSXElement' || parent === 'JSXFragment') && isVisibleString(node.expression)) {
          context.report({ node, messageId: 'text' });
        }
      },
      JSXAttribute(node) {
        if (node.name.type !== 'JSXIdentifier' || !VISIBLE_ATTRIBUTES.has(node.name.name) || node.value === null) {
          return;
        }
        const value = node.value.type === 'JSXExpressionContainer' ? node.value.expression : node.value;
        if (isVisibleString(value)) {
          context.report({ node, messageId: 'attribute', data: { name: node.name.name } });
        }
      },
    };
  },
};

export default rule;
