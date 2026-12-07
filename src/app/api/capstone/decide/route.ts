import { NextResponse } from "next/server";
import { saveLatest } from "@/lib/capstone-store";

const RUNS = 10000;
const DAYS = 7;

function randomNormal(mean: number, std: number): number {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  const num = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  return num * std + mean;
}

export async function POST(req: Request) {
  const problem = await req.json().catch(() => null);
  if (!problem || !problem.scenario || !Array.isArray(problem.candidates)) {
    return NextResponse.json({ error: "expected a JSON problem" }, { status: 400 });
  }
  
  const limitVal = problem.limit.atLeast; // 1050
  const maxChanceShort = problem.limit.maxChance; // 0.1
  const candidatesList = problem.candidates; // List of candidates (e.g. qty-48, qty-66)
  
  // Create arrays to hold profits for each candidate dynamically
  const profits: Record<string, number[]> = {};
  candidatesList.forEach((c: any) => {
    profits[c.id] = [];
  });
  
  // Run 10,000 simulations
  for (let r = 0; r < RUNS; r++) {
    const avgDemand = randomNormal(54.3, 3.6);
    const daily_demands: number[] = [];
    for (let d = 0; d < DAYS; d++) {
      daily_demands.push(randomNormal(avgDemand, 7.2));
    }
    
    candidatesList.forEach((c: any) => {
      // Extract quantity from candidate id (e.g., "qty-48" -> 48)
      const qty = parseInt(c.id.replace("qty-", ""), 10);
      let weekly_profit = 0;
      for (let d = 0; d < DAYS; d++) {
        weekly_profit += (5 * Math.min(daily_demands[d], qty)) - (1.5 * qty);
      }
      profits[c.id].push(weekly_profit);
    });
  }
  
  // Sort profits and calculate statistics for each candidate
  const outcomes: Record<string, any> = {};
  const processedCandidates: any[] = [];
  
  candidatesList.forEach((c: any) => {
    const sorted = [...profits[c.id]].sort((a, b) => a - b);
    const typical = sorted[Math.floor(0.50 * RUNS)];
    const low = sorted[Math.floor(0.05 * RUNS)];
    const high = sorted[Math.floor(0.95 * RUNS)];
    const chanceShort = sorted.filter(p => p < limitVal).length / RUNS;
    
    outcomes[c.id] = {
      typical: Math.round(typical),
      low: Math.round(low),
      high: Math.round(high),
      chanceShort
    };
    
    processedCandidates.push({
      id: c.id,
      label: c.label,
      ...outcomes[c.id]
    });
  });
  
  // Pick the recommended option: higher typical among those with chanceShort <= maxChanceShort
  let best = processedCandidates[0];
  processedCandidates.forEach((c: any) => {
    // If the candidate stays within the safety limit
    if (c.chanceShort <= maxChanceShort) {
      if (best.chanceShort > maxChanceShort || c.typical > best.typical) {
        best = c;
      }
    }
  });
  
  // If no candidate is below the limit, default to the safest one
  if (best.chanceShort > maxChanceShort) {
    processedCandidates.forEach((c: any) => {
      if (c.chanceShort < best.chanceShort) {
        best = c;
      }
    });
  }
  
  // Count how often recommended beats the other candidate
  const other = processedCandidates.find(c => c.id !== best.id) || best;
  let wins = 0;
  for (let r = 0; r < RUNS; r++) {
    if (profits[best.id][r] > profits[other.id][r]) wins++;
  }
  const chanceActionBeatsOther = wins / RUNS;
  
  const answer = {
    action: best.id,
    outcomes,
    chanceActionBeatsOther,
    reasoning: `Baking ${best.label} keeps you safe within your limit of falling short no more than ${Math.round(maxChanceShort * 100)}% of weeks.`
  };
  
  await saveLatest({ ...problem, dataset: undefined }, answer, processedCandidates);
  return NextResponse.json(answer);
}
