import type { Food } from '@health/types';

const food = (
  id: string,
  name: string,
  portionGrams: number,
  [kcal, protein, carbs, fat, fiber, sugar]: [number, number, number, number, number, number],
): Food => ({ id, name, portionGrams, per100g: { kcal, protein, carbs, fat, fiber, sugar } });

/** Valeurs moyennes indicatives pour 100 g, arrondies. */
export const DEMO_FOODS: Food[] = [
  food('oats', "Flocons d'avoine", 60, [370, 13, 59, 7, 10, 1]),
  food('yogurt', 'Yaourt grec nature', 150, [97, 9, 4, 5, 0, 4]),
  food('blueberries', 'Myrtilles', 80, [57, 0.7, 14, 0.3, 2.4, 10]),
  food('banana', 'Banane', 120, [89, 1.1, 23, 0.3, 2.6, 12]),
  food('eggs', 'Œufs', 110, [143, 13, 0.7, 9.5, 0, 0.4]),
  food('bread', 'Pain complet', 70, [247, 10, 41, 3.4, 7, 5]),
  food('rice', 'Riz basmati cuit', 200, [130, 2.7, 28, 0.3, 0.4, 0.1]),
  food('pasta', 'Pâtes complètes cuites', 220, [149, 6, 30, 1.7, 4, 0.8]),
  food('lentils', 'Lentilles cuites', 180, [116, 9, 20, 0.4, 8, 1.8]),
  food('potatoes', 'Pommes de terre vapeur', 220, [80, 1.9, 17, 0.1, 2, 0.8]),
  food('chicken', 'Blanc de poulet', 150, [165, 31, 0, 3.6, 0, 0]),
  food('salmon', 'Saumon', 140, [208, 20, 0, 13, 0, 0]),
  food('tofu', 'Tofu ferme', 130, [144, 15, 3, 8.7, 2.3, 0.6]),
  food('beef', 'Steak haché 5 %', 130, [137, 21, 0, 5, 0, 0]),
  food('broccoli', 'Brocoli', 180, [35, 2.4, 7, 0.4, 3.3, 1.4]),
  food('salad', 'Salade et crudités', 150, [22, 1.2, 4, 0.2, 1.8, 2]),
  food('oil', "Huile d'olive", 12, [884, 0, 0, 100, 0, 0]),
  food('cheese', 'Comté', 35, [417, 27, 0.5, 34, 0, 0.5]),
  food('almonds', 'Amandes', 30, [579, 21, 22, 50, 12, 4]),
  food('apple', 'Pomme', 150, [52, 0.3, 14, 0.2, 2.4, 10]),
  food('chocolate', 'Chocolat noir 70 %', 25, [598, 8, 46, 43, 11, 24]),
  food('soup', 'Soupe de légumes', 300, [40, 1.2, 6, 1.2, 1.5, 2.5]),
];
