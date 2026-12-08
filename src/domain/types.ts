export type SoldierProfession = 'warrior' | 'assassin' | 'mage' | 'special';
export type Profession = SoldierProfession | 'hero';
export type Faction = 'player' | 'enemy';

export interface Position {
  row: number;
  col: number;
}

export interface Unit {
  id: string;
  profession: Profession;
  faction: Faction;
}

export type Board = (Unit | null)[][];

export type PlacementFailureCode =
  | 'out-of-bounds'
  | 'occupied'
  | 'hero-already-placed'
  | 'row-conflict'
  | 'column-conflict'
  | 'region-conflict';

export type PlacementResult =
  | { valid: true }
  | { valid: false; code: PlacementFailureCode; reason: string };
