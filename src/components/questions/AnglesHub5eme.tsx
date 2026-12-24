import { useState } from 'react';
import { ModeCard } from './ModeCard';
import { VividPage } from './ProportionnaliteVividKit';
import { Hat } from './AnglesFigures';
import { RappelsHero, TYPES_THEMES, renderTypesCard } from './AnglesTypes';
import { buildRappels5eme, type TypesEx } from './anglesTypesData';
import { ParallelesHero, renderParallelesCard, themeForParalleles } from './AnglesParalleles';
import { buildParalleles, type ParaEx } from './anglesParallelesData';
import { ProprietesHero, renderProprietesCard, themeForProprietes } from './AnglesProprietes';
import { buildProprietes, type PropEx } from './anglesProprietesData';
import { ExpressStage } from './ExpressStage';
import { goToExercises } from './MiniGameKit';

type Mode = 'rappels' | 'alternes' | 'proprietes';

const MODES: { id: Mode; label: string; icon: string; desc: string }[] = [
  { id: 'rappels', label: 'Rappels de 6ᵉ', icon: '↺', desc: '5 exercices · complémentaires, supplémentaires, adjacents, opposés par le sommet' },
  { id: 'alternes', label: 'Angles alternes-internes et correspondants : reconnaître', icon: '∠', desc: '5 exercices · repérer, nommer et distinguer les paires d’angles formées par une sécante' },
  { id: 'proprietes', label: 'Propriétés de parallélisme', icon: '∥', desc: '6 exercices · si… alors…, calculer des angles, démontrer que des droites sont parallèles' },
];

const TIPS: Record<Mode, { emoji: string; title: string; text: React.ReactNode }> = {
  rappels: { emoji: '🧠', title: 'Astuce', text: <><strong>C</strong>omplémentaires → <strong>9</strong>0° (C avant S, 90 avant 180). Supplémentaires → 180°.</> },
  alternes: { emoji: '🧠', title: 'Astuce', text: <>Pour des angles alternes-internes ou correspondants, vérifie d'abord qu'ils n'ont <strong>pas le même sommet</strong>. Par exemple, <Hat>ABC</Hat> a son sommet en B.</> },
  proprietes: { emoji: '🧠', title: 'Le bon réflexe', text: <>Demande-toi ce que tu <strong>sais</strong> : des droites parallèles (→ angles égaux) ou des angles égaux (→ droites parallèles) ?</> },
};

export function AnglesHub5eme({ accent }: { accent: string; accentSecondary?: string }) {
  const [mode, setMode] = useState<Mode | null>(null);
  if (mode === null) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 560, margin: '0 auto' }}>
        {MODES.map((m) => <ModeCard key={m.id} label={m.label} icon={m.icon} desc={m.desc} accent={accent} onClick={() => setMode(m.id)} />)}
      </div>
    );
  }
  const back = () => {
    setMode(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  if (mode === 'rappels') {
    return (
      <VividPage<TypesEx>
        key={mode}
        accent={accent}
        hero={<RappelsHero onBack={back} />}
        tip={TIPS.rappels}
        build={buildRappels5eme}
        themeFor={(ex) => TYPES_THEMES[ex.kind]}
        renderCard={renderTypesCard}
      />
    );
  }
  if (mode === 'proprietes') {
    return (
      <VividPage<PropEx>
        key={mode}
        accent={accent}
        hero={<><ExpressStage onBack={back} onStart={goToExercises} /><ProprietesHero onBack={back} /></>}
        tip={TIPS.proprietes}
        build={buildProprietes}
        themeFor={themeForProprietes}
        renderCard={renderProprietesCard}
      />
    );
  }
  return (
    <VividPage<ParaEx>
      key={mode}
      accent={accent}
      hero={<ParallelesHero onBack={back} />}
      tip={TIPS.alternes}
      build={buildParalleles}
      themeFor={themeForParalleles}
      renderCard={renderParallelesCard}
    />
  );
}
