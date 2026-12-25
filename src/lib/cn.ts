/** Koşullu sınıf adlarını birleştirir: cn('a', kosul && 'b') */
export const cn = (...classes: (string | false | null | undefined)[]) => classes.filter(Boolean).join(' ')
