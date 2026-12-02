export const samples = [
  { file: 'scarlet-macaw.webp', title: 'Scarlet macaw', subject: 'Wildlife' },
  { file: 'alpine-lake.webp', title: 'Alpine lake', subject: 'Landscape' },
  { file: 'marble-bust.webp', title: 'Marble study', subject: 'Sculpture' },
] as const

export type Demo = typeof samples[number]
export const sampleUrl = (sample: Demo) => import.meta.env.BASE_URL + 'samples/' + sample.file
