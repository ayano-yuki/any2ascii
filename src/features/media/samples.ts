export const samples = [
  { file: 'scarlet-macaw.webp', title: 'Scarlet macaw', ja: 'コンゴウインコ', subject: 'Wildlife', subjectJa: '野生動物' },
  { file: 'alpine-lake.webp', title: 'Alpine lake', ja: 'アルプスの湖', subject: 'Landscape', subjectJa: '風景' },
  { file: 'marble-bust.webp', title: 'Marble study', ja: '大理石の胸像', subject: 'Sculpture', subjectJa: '彫刻' },
] as const

export type Demo = typeof samples[number]
export const sampleUrl = (sample: Demo) => import.meta.env.BASE_URL + 'samples/' + sample.file
