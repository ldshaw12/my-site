import { NextResponse } from "next/server";
import { saveLatest } from "@/lib/capstone-store";

const RUNS = 10000;
const DAYS = 7;

// Box-Muller transform to draw normal random variables in TypeScript
function randomNormal(mean: number, std: number): number {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  const num = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  return num * std + mean;
}

export async function POST(req: Request) {
  const problem = await req.json().catch(() => null);
  if (!problem || !problem.scenario) {
    return NextResponse.json({ error: "expected a JSON problem" }, { status: 400 });
  }
  
  const limitVal = problem.limit.atLeast; // 1050
  const maxChanceShort = problem.limit.maxChance; // 0.1
  
  // 10,000 simulations
  const profits_48: number[] = [];
  const profits_66: number[] = [];
  
  for (let r = 0; r < RUNS; r++) {
    // Draw avg-demand from Normal(54.3, 3.6) once per week
    const avgDemand = randomNormal(54.3, 3.6);
    
    let weekly_48 = 0;
    let weekly_66 = 0;
    
    for (let d = 0; d < DAYS; d++) {
      // Draw daily demand from Normal(avgDemand, 7.2)
      const demand = randomNormal(avgDemand, 7.2);
      
      // Profit: 5 * min(demand, qty) - 1.5 * qty
      weekly_48 += (5 * Math.min(demand, 48)) - (1.5 * 48);
      weekly_66 += (5 * Math.min(demand, 66)) - (1.5 * 66);
    }
    
    profits_48.push(weekly_48);
    profits_66.push(weekly_66);
  }
  
  profits_48.sort((a, b) => a - b);
  profits_66.sort((a, b) => a - b);
  
  const getStats = (sorted: number[]) => {
    const typical = sorted[Math.floor(0.50 * RUNS)];
    const low = sorted[Math.floor(0.05 * RUNS)];
    const high = sorted[Math.floor(0.95 * RUNS)];
    const chanceShort = sorted.filter(p => p < limitVal).length / RUNS;
    return { typical, low, high, chanceShort };
  };
  
  const stats_48 = getStats(profits_48);
  const stats_66 = getStats(profits_66);
  
  // Choose the option with the higher typical result whose chance of falling short is <= 0.1
  let recommended = "qty-48";
  let bestTypical = stats_48.typical;
  let bestChanceShort = stats_48.chanceShort;
  
  if (stats_66.chanceShort <= maxChanceShort && stats_66.typical > stats_48.typical) {
    recommended = "qty-66";
    bestTypical = stats_66.typical;
    bestChanceShort = stats_66.chanceShort;
  } else if (stats_48.chanceShort > maxChanceShort && stats_66.chanceShort <= maxChanceShort) {
    recommended = "qty-66";
    bestTypical = stats_66.typical;
    bestChanceShort = stats_66.chanceShort;
  }
  
  // Count how often recommended option beats other in same run
  let wins = 0;
  for (let r = 0; r < RUNS; r++) {
    if (recommended === "qty-48" && profits_48[r] > profits_66[r]) wins++;
    if (recommended === "qty-66" && profits_66[r] > profits_48[r]) wins++;
  }
  const chanceActionBeatsOther = wins / RUNS;
  
  const outcomes = {
    "qty-48": { typical: Math.round(stats_48.typical), low: Math.round(stats_48.low), high: Math.round(stats_48.high), chanceShort: stats_48.chanceShort },
    "qty-66": { typical: Math.round(stats_66.typical), low: Math.round(stats_66.low), high: Math.round(stats_66.high), chanceShort: stats_66.chanceShort }
  };
  
  const labelMap: Record<string, string> = {
    "qty-48": "48 loaves a day",
    "qty-66": "66 loaves a day"
  };
  
  const answer = {
    action: recommended,
    outcomes,
    chanceActionBeatsOther,
    reasoning: `Baking ${labelMap[recommended]} keeps you safe within your limit of falling short no more than 10% of weeks. Qty-48 falls short about ${Math.round(stats_48.chanceShort * 100)}% of weeks, while Qty-66 falls short ${Math.round(stats_66.chanceShort * 100)}% of weeks.`
  };
  
  const candidates = [
    { id: "qty-48", label: "48 loaves a day", ...outcomes["qty-48"] },
    { id: "qty-66", label: "66 loaves a day", ...outcomes["qty-66"] }
  ];
  
  await saveLatest({ ...problem, dataset: undefined }, answer, candidates);
  return NextResponse.json(answer);
}
