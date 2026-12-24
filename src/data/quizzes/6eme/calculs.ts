import type { QuizDefinition } from '@/types';

export const calculsHub6emeQuiz: QuizDefinition = {
  id: 'vocabulaire-regles',
  available: true,
  title: 'Vocabulaire et règles',
  subtitle: '2 sous-quiz · Vocabulaire · Règles de calcul',
  category: 'Calcul',
  accent: '#6EE7C0',
  accentSecondary: '#A78BFA',
  icon: '( )',
  description: 'Somme, différence, produit, et les priorités : de gauche à droite, parenthèses, multiplication.',
  tags: ['2 sous-quiz', 'Génération aléatoire'],
  renderer: 'calculs-hub-6eme',
  exercises: [],
};
