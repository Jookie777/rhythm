import type { Block, Day, Prefs } from './model';
// Read compatibility for the original English starter content. Never run text replacement on entries, free-form notes or task lists.
const blockDefaults: string[][] = [
  ['Water & something to eat', '喝点水，吃点东西', 'Start with the basics.', '先照顾好身体。'],
  [
    'A little daylight',
    '出去透透气',
    'A gentle walk, if it feels good.',
    '如果身体舒服，就出去走一小段。',
  ],
  ['Space to rest', '留一段时间休息', 'Leave this time unclaimed.', '这段时间，不必安排什么。'],
  [
    'An easy wind-down',
    '早点放松下来',
    'Dim the lights and settle in.',
    '把灯调暗，让自己慢慢安静下来。',
  ],
  [
    'Morning movement',
    '晨间舒展',
    'Yoga, a stretch, and a little daylight.',
    '做做瑜伽，伸个懒腰，晒晒太阳。',
  ],
  [
    'Coffee & a good book',
    '咖啡与闲书',
    'An unhurried hour at the café.',
    '待在咖啡馆，不紧不慢地读一会儿。',
  ],
  ['Deep work', '专心工作', 'One project, notifications off.', '关掉通知，一次只做一件事。'],
  [
    'Lunch & fresh air',
    '吃午饭，散散步',
    'Step away from the screen.',
    '离开屏幕，让眼睛也歇一会儿。',
  ],
  [
    'Music practice',
    '练一会儿音乐',
    'Warm up, then play something for fun.',
    '先热热身，再弹一首自己喜欢的曲子。',
  ],
  [
    'Personal project',
    '自己的小项目',
    'Follow one idea a little further.',
    '挑个感兴趣的点子，动手做一做。',
  ],
  [
    'Dinner with friends',
    '和朋友吃晚饭',
    'Good food and time to catch up.',
    '好好吃顿饭，聊聊彼此的近况。',
  ],
  [
    'Music & movement',
    '音乐与运动',
    'Make space for life after work.',
    '下班后，把时间留给喜欢的事。',
  ],
  [
    'Evening wind-down',
    '睡前放松',
    'Put the phone away and let the day settle.',
    '放下手机，让一天慢慢收尾。',
  ],
];
const routineDefaults: Record<string, Record<string, string>> = {
  morning: {
    'Morning movement': '晨间舒展',
    'Ease into the day': '舒舒服服地开始一天',
    'Drink a glass of water.': '喝一杯水。',
    'Roll out the mat.': '铺好瑜伽垫。',
    'Move for as long as feels good.': '跟着身体的感觉活动一会儿。',
  },
  outside: {
    'Get outside': '出门走走',
    'Find a little daylight': '去有阳光的地方',
    'Put the phone away.': '把手机放到一边。',
    'Step outside or sit by an open window.': '到户外走走，或者打开窗，坐一会儿。',
  },
  evening: {
    'Evening wind-down': '睡前放松',
    'Make room for rest': '给休息留点时间',
    'Leave the phone to charge away from bed.': '把手机放在离床远一点的地方充电。',
    'Write a few lines.': '写几句手记。',
    'Dim the lights.': '把灯调暗。',
  },
};
const protocolDefaults: Record<string, Record<string, string>> = {
  scattered: {
    'My mind is scattered': '心里有点乱',
    'Put both feet on the ground. Take one slow breath.': '双脚踩实地面，慢慢呼吸一次。',
    'Move your phone out of reach.': '把手机放到伸手够不到的地方。',
    'Choose one thing you want to give your attention to.': '选一件此刻想专心做的事。',
  },
  bed: {
    'I’m stuck in bed': '一直起不了床',
    'Sit up and drink some water.': '先坐起来，喝两口水。',
    'Wash your face and change into something comfortable.': '洗把脸，换身舒服的衣服。',
    'Find a little daylight, if that feels good.': '如果觉得舒服，到窗边或户外见见天光。',
    'Choose one small thing you want to do next.': '选一件接下来想做的小事。',
  },
  social: {
    'Wired after socializing': '聚会后还静不下来',
    'Put your phone away for the night.': '把手机放好，今晚就不再看了。',
    'Shower or wash up and change for bed.': '洗个澡，或者简单洗漱，换上睡衣。',
    'Dim the lights. Put on something quiet.': '调暗灯光，放点安静的音乐。',
    'Let the evening end here, or write a few lines.':
      '今晚就到这里吧。如果还想说点什么，可以写几句。',
  },
  scroll: {
    'I’ve been scrolling': '刷手机停不下来',
    'Put the phone face down, beyond arm’s reach.': '把手机屏幕朝下，放到够不着的地方。',
    'Stand up and notice what’s around you.': '站起来，看看身边有什么。',
    'Choose what you’d like the next ten minutes to hold.': '接下来的十分钟，你想怎么过？',
  },
  sleep: {
    'I didn’t sleep enough': '昨晚没睡够',
    'Take a drink and find something easy to eat.': '喝点水，找点简单的东西吃。',
    'Give yourself permission to do less today.': '今天少做一点也可以。',
    'Choose one manageable activity, then leave space to rest.':
      '选一件力所能及的事，再留点时间休息。',
  },
  plans: {
    'My plans changed': '计划被打乱了',
    'Let go of the part of the day that has passed.': '已经过去的那部分，就让它过去。',
    'Name one thing that still matters today.': '想一件今天仍然在意的事。',
    'Give it a little space in the hours ahead.': '在接下来的时间里，给它留一个位置。',
  },
};
const retiredNorth = '生活有安排，也有余地；心里有方向，脚步可以慢。';
const principles: Record<string, string> = {
  'Structured without being rigid. Free without being scattered.': retiredNorth,
  'I can begin again at any point in the day.': '一天里的任何时候，我都可以重新开始。',
  'Rest is something I can choose on purpose.': '休息也是我主动做的选择。',
  'Make room for movement, music, and the people I love.': '给运动、音乐和我在乎的人留点时间。',
};
const translated = (text: string, scope: Record<string, string>) =>
  Object.hasOwn(scope, text) ? scope[text] : text;
function localBlock(b: Block): Block {
  const factory = blockDefaults.find(([oldTitle]) => oldTitle === b.title);
  if (factory)
    return { ...b, title: factory[1], detail: b.detail === factory[2] ? factory[3] : b.detail };
  // A user may rename a suggested block but leave its original note.
  const note = blockDefaults.find((row) => row[2] === b.detail);
  if (note) return { ...b, detail: note[3] };
  return b.detail === 'A fresh place to begin.' ? { ...b, detail: '从这件小事重新开始。' } : b;
}
export function localizedDay(d: Day): Day {
  return {
    ...d,
    blocks: d.blocks.map(localBlock),
    archived: d.archived.map(localBlock),
    resets: d.resets.map((r) => {
      const scope = Object.values(protocolDefaults).find((s) => Object.keys(s)[0] === r.trigger);
      return scope
        ? {
            ...r,
            trigger: translated(r.trigger, scope),
            steps: r.steps.map((s) => translated(s, scope)),
          }
        : r;
    }),
  };
}
export function localizedPrefs(p: Prefs): Prefs {
  const north = translated(p.north, principles);
  return {
    ...p,
    north: north === retiredNorth ? '' : north,
    ...(p.thoughts && {
      thoughts: p.thoughts.filter(
        (t) => t.id !== 'north' || translated(t.text, principles) !== retiredNorth,
      ),
    }),
    principles: p.principles.map((s) => translated(s, principles)),
    routines: p.routines.map((r) => {
      const rows = Object.hasOwn(routineDefaults, r.id) ? routineDefaults[r.id] : undefined;
      return rows
        ? {
            ...r,
            title: translated(r.title, rows),
            detail: translated(r.detail, rows),
            steps: r.steps.map((s) => translated(s, rows)),
          }
        : r;
    }),
    protocols: p.protocols.map((r) => {
      const rows = Object.hasOwn(protocolDefaults, r.id) ? protocolDefaults[r.id] : undefined;
      return rows
        ? { ...r, title: translated(r.title, rows), steps: r.steps.map((s) => translated(s, rows)) }
        : r;
    }),
    templates: p.templates.map((t) => ({ ...t, blocks: t.blocks.map(localBlock) })),
  };
}
