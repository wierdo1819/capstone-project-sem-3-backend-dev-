// Personalised diet planner: Mifflin-St Jeor BMR -> TDEE -> goal calories -> macros -> scaled Indian meal plan
const ACTIVITY = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, athlete: 1.9 };
const GOALS = { lose: -500, maintain: 0, gain: 300 };
const LB = 0.45359237, IN = 2.54;

// item: [name, unit, baseQty, kcal, protein_g]
const MEALS = {
  veg: {
    Breakfast: [['Moong dal chilla', 'piece', 2, 190, 12], ['Paneer bhurji', 'g', 100, 265, 18], ['Banana', 'piece', 1, 105, 1]],
    Lunch: [['Roti', 'piece', 2, 200, 6], ['Dal (cooked)', 'g', 200, 230, 14], ['Paneer sabzi', 'g', 100, 260, 16], ['Salad', 'bowl', 1, 40, 2]],
    Snack: [['Roasted chana', 'g', 50, 185, 10], ['Curd (dahi)', 'g', 200, 120, 7]],
    Dinner: [['Soya chunk curry (dry weight)', 'g', 50, 170, 26], ['Roti', 'piece', 2, 200, 6], ['Sauteed vegetables', 'g', 150, 90, 4]],
    'Post-workout': [['Whey protein', 'scoop', 1, 120, 24], ['Banana', 'piece', 1, 105, 1]]
  },
  egg: {
    Breakfast: [['Whole eggs, scrambled', 'egg', 3, 215, 18], ['Whole wheat toast', 'slice', 2, 160, 6], ['Banana', 'piece', 1, 105, 1]],
    Lunch: [['Roti', 'piece', 2, 200, 6], ['Dal (cooked)', 'g', 200, 230, 14], ['Egg curry', 'egg', 2, 190, 13], ['Salad', 'bowl', 1, 40, 2]],
    Snack: [['Boiled eggs', 'egg', 2, 155, 13], ['Roasted chana', 'g', 30, 110, 6]],
    Dinner: [['Paneer or soya curry', 'g', 100, 220, 20], ['Roti', 'piece', 2, 200, 6], ['Sauteed vegetables', 'g', 150, 90, 4]],
    'Post-workout': [['Whey protein', 'scoop', 1, 120, 24], ['Banana', 'piece', 1, 105, 1]]
  },
  nonveg: {
    Breakfast: [['Egg omelette', 'egg', 3, 230, 18], ['Oats cooked in milk', 'g', 200, 210, 9], ['Banana', 'piece', 1, 105, 1]],
    Lunch: [['Grilled chicken breast', 'g', 150, 248, 46], ['Cooked rice', 'g', 200, 260, 5], ['Mixed vegetable sabzi', 'g', 150, 120, 4]],
    Snack: [['Boiled eggs', 'egg', 2, 155, 13], ['Peanuts, roasted', 'g', 25, 145, 6]],
    Dinner: [['Fish or chicken curry', 'g', 150, 220, 30], ['Roti', 'piece', 2, 200, 6], ['Salad', 'bowl', 1, 40, 2]],
    'Post-workout': [['Whey protein', 'scoop', 1, 120, 24], ['Banana', 'piece', 1, 105, 1]]
  }
};
const SPLIT = { Breakfast: 0.25, Lunch: 0.30, Snack: 0.12, Dinner: 0.25, 'Post-workout': 0.08 };

function num(v, min, max, label) {
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(`${label} must be between ${min} and ${max}`);
  return n;
}

function parse(i) {
  const age = num(i.age, 14, 80, 'Age');
  const gender = ['male', 'female'].includes(i.gender) ? i.gender : (() => { throw new Error('Choose male or female'); })();
  const wUnit = i.weightUnit === 'lb' ? 'lb' : 'kg';
  const weightKg = wUnit === 'lb' ? num(i.weight, 66, 660, 'Weight (lb)') * LB : num(i.weight, 30, 300, 'Weight (kg)');
  let heightCm;
  if (i.heightUnit === 'ft') heightCm = (num(i.heightFt, 3, 8, 'Feet') * 12 + num(i.heightIn ?? 0, 0, 11.9, 'Inches')) * IN;
  else heightCm = num(i.heightCm, 120, 250, 'Height (cm)');
  const activity = ACTIVITY[i.activity] ? i.activity : (() => { throw new Error('Choose an activity level'); })();
  const goal = GOALS[i.goal] !== undefined ? i.goal : (() => { throw new Error('Choose a goal'); })();
  const pref = MEALS[i.pref] ? i.pref : 'veg';
  return { age, gender, weightKg, heightCm, activity, goal, pref, wUnit };
}

function fmtQty(unit, q) {
  if (unit === 'g') return `${Math.max(5, Math.round(q / 5) * 5)} g`;
  const whole = ['egg'].includes(unit);
  const v = whole ? Math.max(1, Math.round(q)) : Math.max(0.5, Math.round(q * 2) / 2);
  const word = unit === 'piece' ? (v === 1 ? 'piece' : 'pieces') : unit === 'egg' ? (v === 1 ? 'egg' : 'eggs') : unit === 'slice' ? (v === 1 ? 'slice' : 'slices') : unit === 'scoop' ? (v === 1 ? 'scoop' : 'scoops') : unit;
  return { text: `${v} ${word}`, v };
}

function calcPlan(input) {
  const p = parse(input);
  const bmr = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.gender === 'male' ? 5 : -161);
  const tdee = bmr * ACTIVITY[p.activity];
  const floor = p.gender === 'male' ? 1500 : 1200;
  let calories = Math.max(floor, Math.round((tdee + GOALS[p.goal]) / 10) * 10);
  const proteinPerKg = p.goal === 'lose' ? 2.1 : p.goal === 'gain' ? 2.0 : 1.8;
  const protein = Math.round(p.weightKg * proteinPerKg);
  const fat = Math.round((calories * 0.25) / 9);
  const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4));
  const bmi = p.weightKg / Math.pow(p.heightCm / 100, 2);
  const bmiCat = bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Healthy range' : bmi < 30 ? 'Overweight range' : 'Obese range';
  const water = Math.round((p.weightKg * 0.035) * 10) / 10;

  const meals = Object.entries(MEALS[p.pref]).map(([name, items]) => {
    const target = calories * SPLIT[name];
    const base = items.reduce((s, it) => s + it[3], 0);
    const f = Math.min(3, Math.max(0.5, target / base));
    let kcal = 0, prot = 0;
    const list = items.map(([n, unit, qty, k, pr]) => {
      const scaled = qty * f;
      const q = fmtQty(unit, scaled);
      const actualQty = unit === 'g' ? Math.max(5, Math.round(scaled / 5) * 5) : q.v;
      const ratio = actualQty / qty;
      kcal += k * ratio; prot += pr * ratio;
      return `${unit === 'g' ? q : q.text} ${n}`;
    });
    return { name, items: list, kcal: Math.round(kcal), protein: Math.round(prot) };
  });
  const planKcal = meals.reduce((s, m) => s + m.kcal, 0);
  const planProtein = meals.reduce((s, m) => s + m.protein, 0);
  const weekly = Math.round((GOALS[p.goal] * 7 / 7700) * 100) / 100;

  return {
    inputs: { age: p.age, gender: p.gender, weightKg: Math.round(p.weightKg * 10) / 10, heightCm: Math.round(p.heightCm), activity: p.activity, goal: p.goal, pref: p.pref },
    bmr: Math.round(bmr), tdee: Math.round(tdee), calories, protein, carbs, fat, water,
    bmi: Math.round(bmi * 10) / 10, bmiCategory: bmiCat,
    expectedWeeklyChangeKg: weekly,
    meals, planKcal, planProtein,
    notes: [
      p.goal === 'lose' ? 'Deficit is capped at a safe minimum. Aim to lose roughly 0.4-0.5 kg per week.' : p.goal === 'gain' ? 'A small surplus keeps weight gain mostly lean. Expect roughly 0.25-0.35 kg per week.' : 'Maintenance calories: adjust by 100-150 kcal if your weight drifts over 2-3 weeks.',
      'This is an estimate, not medical advice. If you have a medical condition, are pregnant or under 18, check with a doctor or dietitian first.'
    ]
  };
}

module.exports = { calcPlan };
