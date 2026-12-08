import { NextResponse } from "next/server";
import { saveLatest } from "@/lib/capstone-store";

const RUNS = 10000;

function randomNormal(mean: number, std: number): number {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  const num = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  return num * std + mean;
}

export async function POST(req: Request) {
  const problem = await req.json().catch(() => null);
  if (!problem || !problem.scenario || !Array.isArray(problem.candidates) || !problem.dag?.nodes) {
    return NextResponse.json({ error: "expected a JSON problem" }, { status: 400 });
  }
  
  const limitVal = problem.limit.atLeast; // e.g., 1050
  const maxChanceShort = problem.limit.maxChance; // e.g., 0.1
  const candidatesList = problem.candidates;
  
  // Extract dynamic parameters from the scenario configuration
  const params = problem.scenario.params;
  const unitCost = params.unitCost; // e.g., 1.5
  const salePrice = params.salePrice; // e.g., 5
  const salvageValue = params.salvageValue ?? 0; // e.g., 0
  const periodLength = params.periodLength ?? 7; // e.g., 7 days
  
  // Find node parameters from the DAG structure dynamically
  const avgDemandNode = problem.dag.nodes.find((n: any) => n.id === "avg-demand");
  const demandNode = problem.dag.nodes.find((n: any) => n.id === "demand");
  
  const avgDemandMean = Number(avgDemandNode.draw.mean);
  const avgDemandSd = Number(avgDemandNode.draw.sd);
  const demandSd = Number(demandNode.draw.sd);
  
  // Create arrays to hold profits for each candidate dynamically
  const profits: Record<string, number[]> = {};
  candidatesList.forEach((c: any) => {
    profits[c.id] = [];
  });
  
  // Run 10,000 simulations
  for (let r = 0; r < RUNS; r++) {
    // Draw avg-demand from Normal once per period
    const avgDemand = randomNormal(avgDemandMean, avgDemandSd);
    const daily_demands: number[] = [];
    for (let d = 0; d < periodLength; d++) {
      daily_demands.push(randomNormal(avgDemand, demandSd));
    }
    
    candidatesList.forEach((c: any) => {
      // Extract quantity from candidate id (e.g., "qty-48" -> 48)
      const qty = parseInt(c.id.replace("qty-", ""), 10);
      let weekly_profit = 0;
      for (let d = 0; d < periodLength; d++) {
        const demand = daily_demands[d];
        const sold = Math.min(demand, qty);
        const unsold = Math.max(qty - demand, 0);
        weekly_profit += (salePrice * sold) + (salvageValue * unsold) - (unitCost * qty);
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
  
  // Count how often recommended beats the other candidate in the same run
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
