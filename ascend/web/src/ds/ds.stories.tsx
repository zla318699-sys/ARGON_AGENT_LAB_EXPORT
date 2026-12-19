import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge, Button, GlassCard, Notice, Skeleton, TextField } from './index';

const meta: Meta = { title: 'Design system/Aurora Glass' };
export default meta;

export const Parts: StoryObj = {
  render: () => (
    <div className="grid max-w-md gap-4 p-6">
      <GlassCard className="flex flex-col gap-3">
        <TextField label="البريد الإلكتروني" dir="ltr" placeholder="student@ascend.demo" />
        <div className="flex gap-2">
          <Button>دخول</Button>
          <Button variant="quiet">إلغاء</Button>
          <Button pending>جارٍ الدخول…</Button>
        </div>
        <div className="flex gap-2">
          <Badge>مذاكرة</Badge>
          <Badge tone="secondary">مراجعة</Badge>
          <Badge tone="danger">متأخرة</Badge>
        </div>
        <Notice>اتحفظ.</Notice>
        <Notice tone="danger">البريد أو كلمة المرور مش صح.</Notice>
        <Skeleton className="h-12" />
      </GlassCard>
    </div>
  ),
};
