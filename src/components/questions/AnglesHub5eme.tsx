import { useState } from 'react';
import { ModeCard } from './ModeCard';
import { VividPage } from './ProportionnaliteVividKit';
import { Hat } from './AnglesFigures';
import { RappelsHero, TYPES_THEMES, renderTypesCard } from './AnglesTypes';
import { buildRappels5eme, type TypesEx } from './anglesTypesData';
import { ParallelesHero, renderParallelesCard, themeForParalleles } from './AnglesParalleles';
import { buildParalleles, type ParaEx } from './anglesParallelesData';

type Mode = 'rappels' | 'alternes';

const MODES: { id: Mode; label: string; icon: string; desc: string }[] = [
  { id: 'rappels', label: 'Rappels de 6ᵉ', icon: '↺', desc: '5 exercices · complémentaires, supplémentaires, adjacents, opposés par le sommet' },
  { id: 'alternes', label: 'Angles alternes-internes et correspondants : reconnaître', icon: '∠', desc: '5 exercices · repérer, nommer et distinguer les paires d’angles formées par une sécante' },
];

const TIPS: Record<Mode, { emoji: string; title: string; text: React.ReactNode }> = {
  rappels: { emoji: '🧠', title: 'Astuce', text: <><strong>C</strong>omplémentaires → <strong>9</strong>0° (C avant S, 90 avant 180). Supplémentaires → 180°.</> },
  alternes: { emoji: '🧠', title: 'Astuce', text: <>Pour des angles alternes-internes ou correspondants, vérifie d'abord qu'ils n'ont <strong>pas le même sommet</strong>. Par exemple, <Hat>ABC</Hat> a son sommet en B.</> },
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
