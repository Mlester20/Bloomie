export const PAIN_MAX = 10;

export function painLabel(pain: number): 'No pain' | 'Mild' | 'Moderate' | 'Severe' {
  if (pain <= 0) return 'No pain';
  if (pain <= 3) return 'Mild';
  if (pain <= 6) return 'Moderate';
  return 'Severe';
}
