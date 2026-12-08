export type Stage = 1 | 2 | 3 | 4

export const treeStage = (count: number): Stage => (count <= 10 ? 1 : count <= 30 ? 2 : count <= 60 ? 3 : 4)

export const stageScale = (stage: Stage) => ({ 1: 1, 2: 1.35, 3: 1.7, 4: 2.1 })[stage]
