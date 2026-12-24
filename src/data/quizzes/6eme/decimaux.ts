import type { QuizDefinition } from '@/types';

export const decimauxQuiz: QuizDefinition = {
  id: 'decimaux',
  available: true,
  title: 'Nombres décimaux',
  subtitle: '5 sous-quiz · Écriture · Repérage · Comparer · Additionner et soustraire · Multiplier',
  category: 'Calcul',
  accent: '#34D399',
  accentSecondary: '#60A5FA',
  icon: '0,1',
  description:
    "Écriture décimale, repérage sur une demi-droite graduée, comparaison, addition, soustraction et multiplication de nombres décimaux.",
  tags: ['5 sous-quiz', 'Génération aléatoire'],
  renderer: 'decimaux-parent-hub-6eme',
  exercises: [],
};
