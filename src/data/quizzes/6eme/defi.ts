import type { QuizDefinition } from '@/types';

export const defi6emeQuiz: QuizDefinition = {
  id: 'defi-du-jour',
  available: true,
  title: 'Défi du jour',
  subtitle: '1 minute · 5 thèmes · 5 questions',
  category: 'Calcul',
  accent: '#F472B6',
  accentSecondary: '#A78BFA',
  icon: '⏱',
  description: 'La roue choisit cinq thèmes de l’année : tu as une minute pour répondre aux cinq questions.',
  tags: ['1 minute', 'Tous les thèmes'],
  renderer: 'defi-6eme',
  exercises: [],
};
