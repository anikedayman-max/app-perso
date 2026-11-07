import { Navigate, Route, Routes } from 'react-router';
import { AddPage } from './AddPage';
import { FoodPage } from './FoodPage';
import { NewFoodPage } from './NewFoodPage';
import { TodayPage } from './TodayPage';
import { BASE } from './ui';

/**
 * Module Nutrition : journal alimentaire, catalogue Ciqual + aliments perso.
 * Étapes suivantes (cahier des charges) : objectifs et poids, code-barres
 * (worker nutrition), photo du repas.
 */
export default function NutritionModule() {
  return (
    <div className="mx-auto max-w-2xl">
      <Routes>
        <Route index element={<TodayPage />} />
        <Route path="ajouter" element={<AddPage />} />
        <Route path="aliment/:id" element={<FoodPage />} />
        <Route path="nouvel-aliment" element={<NewFoodPage />} />
        <Route path="*" element={<Navigate to={BASE} replace />} />
      </Routes>
    </div>
  );
}
