// Display names only: keep the old keys stable for navigation, backups and analytics.
import type { Kind, Mode, Prefs } from './model';
export const dayMode: Record<Mode, string> = {
  Normal: '平常日',
  Slow: '慢节奏日',
  Recovery: '休整日',
};
export const activity: Record<Kind, string> = {
  Movement: '运动',
  Focus: '专注',
  Nourishment: '饮食',
  Music: '音乐',
  Connection: '相聚',
  Rest: '休息',
  'Open space': '留白',
};
export const appearance: Record<Prefs['theme'], string> = {
  Light: '浅色',
  Dark: '深色',
  System: '跟随系统',
};
export const pageName = {
  Today: '今日',
  Journal: '手记',
  Insights: '回望',
} as const;
export const todoListName = { day: "Today's TODOs", life: 'Life TODOs' } as const;
const recordedLabels: Readonly<Record<string, string>> = {
  Low: '偏低',
  Steady: '平稳',
  High: '充沛',
  Calm: '平静',
  Happy: '开心',
  Excited: '激动',
  Wired: '亢奋',
  Clear: '清醒',
  Scattered: '心绪不宁',
  Groggy: '昏沉',
  Overstimulated: '静不下来',
  Tired: '疲惫',
  Restful: '睡得安稳',
  Mixed: '一般',
  Restless: '睡不踏实',
  Yes: '有帮助',
  'A little': '有一点',
  'Not this time': '这次没有',
  'Apple Notes': '来自备忘录',
  'Free writing': '自由书写',
  'Daily check-in': '今日状态',
  'Daily note': '随手记',
  'Evening reflection': '晚间回顾',
  'Reset reflection': '调整后的感受',
};
export const recordedLabel = (value: string) =>
  Object.hasOwn(recordedLabels, value) ? recordedLabels[value] : value;
