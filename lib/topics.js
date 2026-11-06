export const topics = [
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
export function topicFor(category, id = 'food') {
  const index = topics.findIndex((t) => t.id === id);
  if (!prompts[category] || index < 0) return null;
  return {
    ...topics[index],
    first: prompts[category][index],
    hint: '困りごとの有無を決めつけず、最近の一場面を聞きます。',
  };
}
