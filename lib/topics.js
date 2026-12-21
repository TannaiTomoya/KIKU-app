// Shared topics use the same keys across roles so interviews can be compared.
const shared = [
  {
    id: 'experience',
    label: '利用体験',
    customer: '最後にこのサービスを使ったとき、どんなことをしましたか？',
    team: '直近でチームのツールを使ったとき、どんな作業をしましたか？',
    partner: '前回、私たちとお取引をしたときの流れを教えていただけますか？',
    first: '直近で利用したときのことを、最初から教えていただけますか？',
  },
  {
    id: 'choice',
    label: '選んだ理由',
    customer: 'このサービスを選んだとき、ほかに何を検討しましたか？',
    team: '今のやり方に決まったときのことを教えていただけますか？',
    partner: '直近で取引先を選んだとき、何を基準にしましたか？',
    first: '最後にそれを選んだとき、何を決め手にしましたか？',
  },
  {
    id: 'friction',
    label: '困りごと',
    customer: '最近、利用中に手が止まった場面はありましたか？',
    team: 'ここ一週間の仕事で、予定どおりに進まない場面はありましたか？',
    partner: '前回のお取引で、確認し直したことはありましたか？',
    first: '最近、思ったように進まなかったことはありましたか？',
  },
  {
    id: 'daily',
    label: '日々の習慣',
    customer: '普段どんな場面で使っていますか？ 直近の例を一つ教えてください。',
    team: '昨日の仕事で、繰り返し行った作業を一つ教えていただけますか？',
    partner: '直近の発注では、どのような手順で進めましたか？',
    first: '昨日、いつもどおりに行ったことを一つ教えていただけますか？',
  },
  {
    id: 'usage',
    label: '予約・利用方法',
    first: '最近、予約や利用の手続きをしたとき、どんな順番で進めましたか？',
  },
];
const original = [
  { id: 'food', label: '店舗・飲食店の案内' },
  { id: 'usage', label: '予約・利用方法' },
  { id: 'daily', label: '日々の対応' },
];
const prompts = {
  reception: [
    '最近、食事場所について聞かれたとき、どのように案内しましたか？',
    '最近、予約や施設の利用方法を聞かれたとき、どのように案内しましたか？',
    '最近の受付で、繰り返し行った対応を一つ教えていただけますか？',
  ],
  parent: [
    '最近、お子さんと出かけた日に、食事場所をどのように選びましたか？',
    '最近、施設を予約・利用したとき、どのように手続きを進めましたか？',
    '最近、お子さんと施設を利用した日の過ごし方を教えていただけますか？',
  ],
  restaurant: [
    '最近、お客様から営業情報を聞かれたとき、どのように案内しましたか？',
    '最近、予約やお店の利用方法を聞かれたとき、どのように対応しましたか？',
    '最近のお店で、繰り返し行った対応を一つ教えていただけますか？',
  ],
};
const custom = {
  id: 'custom',
  label: '自由入力',
  first: '最近の具体的な出来事を一つ、教えていただけますか？',
};
export function topicsFor(category) {
  if (Object.hasOwn(prompts, category)) return [...original, custom];
  return ['customer', 'team', 'partner', 'custom'].includes(category) ? [...shared, custom] : [];
}
export function topicFor(category, id) {
  const list = topicsFor(category);
  const t = id === undefined ? list[0] : list.find((item) => item.id === id);
  if (!t) return null;
  return {
    id: t.id,
    label: t.label,
    first: (category !== 'custom' && t[category]) || t.first || prompts[category][list.indexOf(t)],
    hint: '一般論に広がったら、直近の一場面に戻って聞いてみましょう。',
  };
}
export function openingFor(p) {
  const topic = topicFor(p.category, p.topic);
  if (!topic) return null;
  const title = p.topic === 'custom' && p.customTopic?.trim();
  return {
    ...topic,
    label: title || topic.label,
    first:
      p.opening?.trim() ||
      (title ? '「' + title + '」について、最近の出来事を一つ教えていただけますか？' : topic.first),
  };
}
