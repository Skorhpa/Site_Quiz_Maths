import { useState } from 'react';
import { ModeCard } from './ModeCard';
import { CalculsPage, type CalcMode } from './Calculs6eme';

const MODES: { id: CalcMode; label: string; icon: string; desc: string }[] = [
  { id: 'vocabulaire', label: 'Vocabulaire', icon: 'Aa', desc: '5 exercices · somme, différence, produit, termes, facteurs' },
  { id: 'regles', label: 'Règles de calcul', icon: '( )', desc: '6 exercices · gauche à droite, parenthèses, priorité de la multiplication' },
];

export function CalculsHub6eme({ accent }: { accent: string; accentSecondary?: string }) {
  const [mode, setMode] = useState<CalcMode | null>(null);
  if (mode === null) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 560, margin: '0 auto' }}>
        {MODES.map((m) => <ModeCard key={m.id} label={m.label} icon={m.icon} desc={m.desc} accent={accent} onClick={() => setMode(m.id)} />)}
      </div>
    );
  }
  return (
    <CalculsPage
      mode={mode}
      accent={accent}
      onBack={() => { setMode(null); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
    />
  );
}
