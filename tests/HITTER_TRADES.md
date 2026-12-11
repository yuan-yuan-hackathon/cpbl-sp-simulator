# Hitter-for-hitter screening

The upstream page now offers a separate hitter-exchange mode. The existing cross-metric search and frozen simulations remain unchanged.

- Automatic one-for-one screening uses historical offensive SP grouped by registered position relative to the fixed six-team group mean. The outgoing player's SP is subtracted from their registered group; the incoming player's SP is added to the selected receiving group. Same-group exchanges therefore deduct outgoing cost before reporting improvement.
- Both selected groups must have a negative gap and improve by at least 0.1 SP; the outgoing registered groups must retain nonnegative surplus. Automatic candidates still exclude fixed protected names and the user's saved keep list.
- Receiving position choices require at least one actual historical start and show the count. This is an eligibility clue, not evidence of defensive ability. Registered grouping and actual starting position are different sources and are explicitly labelled.
- Manual selection includes protected domestic hitters with at least 50 PA, but labels them as protected and never promotes an ineligible/manual scenario to an automatic recommendation. Missing group data is not replaced with zero.
- Hitter swaps are labelled pending downstream validation. No pitcher simulation, frozen batch result, or forecast net runs is reused for them.
- The existing bridge passes player identities and direction only. Downstream historical automatic allocation can choose different positions and still uses its existing league-average replacements. This change does not implement actual reserve allocation, full-season PA costs, or override model predictions to produce positive results.

## Checks

```sh
node tests/hitter-trades.cjs
npm install --prefix /tmp/cpbl-dom-check jsdom@31.2.0 --no-audit --no-fund
NODE_PATH=/tmp/cpbl-dom-check/node_modules node tests/hitter-trades-dom.cjs
```

The DOM integration test uses real page scripts, real identity-checking bridges, the real downstream engine and snapshot hash, with an in-process worker transport. It checks the Lin Tse-pin / Chang Hao-wei manual exchange, selected CF/2B positions, correct padded IDs and teams, downstream outputs, lineup import payload, and the original demo after switching back. It is a DOM integration test, not a visual browser or deployed-homepage test.
