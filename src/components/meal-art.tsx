export type Dish = "breakfast" | "lunch" | "dinner" | "salad";

export function Plate({ dish }: { dish: Dish }) {
  return <span className="plate" data-dish={dish} aria-hidden="true" />;
}

export function MealArt({ dish = "lunch" }: { dish?: Dish }) {
  return <div aria-hidden="true" className="meal-art">
    <svg className="contours" viewBox="0 0 420 250" preserveAspectRatio="none" fill="none">
      {Array.from({length: 19}, (_, i) => (
        <path key={i} stroke="currentColor" strokeWidth=".8"
          d={`M ${-20 + i * 9} 258 C ${168 + i * 5} 225, ${75 + i * 7} 24, ${238 + i * 4} -22`} />
      ))}
    </svg>
    <Plate key={dish} dish={dish} />
  </div>;
}
