/**
 * RESPONSABILIDADE: Regras puras de progresso. Calcula resumo e conquistas sem depender da interface ou do banco.
 */

export type ProfileSummary = {
  totalMatches: number
  totalPoints: number
  bestScore: number
}

export type ProfileAchievement = {
  id: string
  icon: string
  title: string
  detail: string
  unlocked: boolean
}

export function getProfileAchievements(summary: ProfileSummary): ProfileAchievement[] {
  return [
    {
      id: 'first-match',
      icon: '01',
      title: 'Primeira partida',
      detail: 'Registre sua primeira partida online.',
      unlocked: summary.totalMatches >= 1,
    },
    {
      id: 'arcade-veteran',
      icon: '05',
      title: 'Arcade veterano',
      detail: 'Jogue 5 partidas online.',
      unlocked: summary.totalMatches >= 5,
    },
    {
      id: 'century',
      icon: '100',
      title: 'Centenário',
      detail: 'Some 100 pontos em partidas.',
      unlocked: summary.totalPoints >= 100,
    },
    {
      id: 'high-score',
      icon: '7+',
      title: 'Pontuação máxima',
      detail: 'Alcance 7 pontos em uma partida.',
      unlocked: summary.bestScore >= 7,
    },
  ]
}
