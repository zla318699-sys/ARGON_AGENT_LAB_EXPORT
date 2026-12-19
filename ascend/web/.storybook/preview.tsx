import type { Preview } from '@storybook/react-vite';
import '../src/index.css';

const preview: Preview = {
  globalTypes: {
    theme: { description: 'Aurora Glass theme', toolbar: { items: ['dark', 'light'], dynamicTitle: true } },
    dir: { description: 'Direction', toolbar: { items: ['rtl', 'ltr'], dynamicTitle: true } },
  },
  initialGlobals: { theme: 'dark', dir: 'rtl' },
  decorators: [
    (Story, { globals }) => {
      document.documentElement.dataset.theme = globals.theme;
      document.documentElement.dir = globals.dir;
      document.documentElement.lang = globals.dir === 'rtl' ? 'ar' : 'en';
      return Story();
    },
  ],
};

export default preview;
