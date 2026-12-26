import type { Topic } from '@/types';
import { defi5emeQuiz } from './defi';
import { fractionsHub5emeQuiz } from './fractions-hub';
import { calculsHub5emeQuiz } from './calculs-hub';
import { arithHub5emeQuiz } from './arith-hub';
import { tablesHub5emeQuiz } from './tables';
import { relatifsHub5emeQuiz } from './relatifs';
import { proportionnaliteHub5emeQuiz } from './proportionnalite';
import { symetrieCentraleHub5emeQuiz } from './symetrie-centrale';
import { anglesHub5emeQuiz } from './angles';
import { calculLitteralHub5emeQuiz } from './calcul-litteral';

export const topics: Topic[] = [
  defi5emeQuiz,
  fractionsHub5emeQuiz,
  calculsHub5emeQuiz,
  calculLitteralHub5emeQuiz,
  arithHub5emeQuiz,
  tablesHub5emeQuiz,
  relatifsHub5emeQuiz,
  proportionnaliteHub5emeQuiz,
  symetrieCentraleHub5emeQuiz,
  anglesHub5emeQuiz,
];
