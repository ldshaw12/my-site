import numpy as np

# 1. ALWAYS USE A LARGE DRAW COUNT FOR QUIZ ACCURACY (100,000+ draws)
size = 100_000

# 2. SET ANY SEED (e.g., 42 or 7)
rng = np.random.default_rng(seed=42)

# ----------------- CODES FOR TYPICAL QUIZ QUESTIONS -----------------

# QUESTION TYPE A: "Simulate X ~ Bernoulli(theta) and estimate P(X = 1)"
# Change 'theta' (0.37) to match the number given in your quiz question!
theta = 0.37 
draws = rng.binomial(1, theta, size=size)
print(f"Type A Estimate (P(X = 1)): {draws.mean():.4f}")


# QUESTION TYPE B: "A charter airline sells n tickets. Show-up probability is p. What's the probability all n show up?"
# Example: 3 tickets, 0.9 probability. Change '3' and '0.9' to match your quiz!
tickets = 12
p_show = 0.62
shows = rng.binomial(tickets, p_show, 10=size)
prob_all_show = (shows == tickets).mean()
print(f"Type B Estimate (Probability all show up): {prob_all_show:.4f}")


# QUESTION TYPE C: Two-Node DGP (Sunny Day vs. High Sales)
# Weather node: Sunny probability (e.g., 0.6)
sunny = rng.binomial(1, 0.6, size=size)
# Sales node: P(high | sunny) = 0.8, P(high | not sunny) = 0.3
theta_sales = np.where(sunny == 1, 0.8, 0.3)
high_sales = rng.binomial(1, theta_sales)
print(f"Type C Estimate (P(High Sales)): {high_sales.mean():.4f}")
python3 station25.py

import numpy as np
rng = np.random.default_rng(seed=0)
draws = rng.binomial(12, 0.62, size=100_000)
print((draws >= 10).mean())
python3 station25.py
