# CareSignal — Engineering Standards

These standards adapt Google's published engineering practices to the size and
safety risk of CareSignal.

## Change standard

Every change must improve or preserve overall code health. Correct behavior is
necessary but not sufficient: the design must remain understandable,
testable, secure, and easy to change.

Review in this order:

1. problem-statement alignment and user value;
2. safety and privacy invariants;
3. overall design and component boundaries;
4. functionality and failure behavior;
5. complexity, naming, readability, and documentation;
6. tests and operational evidence.

Prefer the smallest coherent change that proves one behavior. Avoid unrelated
cleanup in feature changes.

## Design rules

- Keep policy separate from presentation and providers.
- Prefer pure functions and explicit data flow.
- Make invalid states unrepresentable where practical.
- Use exhaustive enumerated domains instead of magic strings.
- Reject ambiguity at trust boundaries.
- Choose simple, boring infrastructure unless complexity proves user value.
- Do not add abstraction before there are two real consumers or a clear trust
  boundary.
- Optimize code for its next reader, not for cleverness.

## Function and component rules

- One primary responsibility.
- Descriptive names that communicate domain meaning.
- Small public surface and explicit inputs/outputs.
- Early returns for invalid or exceptional states.
- No hidden network, storage, or navigation side effects in domain functions.
- Comments explain why, constraints, or non-obvious safety decisions; code
  explains what.
- User-visible errors are actionable and never expose internal/provider data.

## Testing rules

- Test behavior through public APIs.
- Test observable state, not internal call choreography.
- Prefer fast deterministic unit tests; use broader tests for boundary
  integration and complete journeys.
- Name tests after the behavior being protected.
- Keep setup local and readable; do not put control-flow logic in tests.
- A failure message should identify the broken behavior.
- Every bug fix starts with or adds a regression test.
- Safety fixtures are data and must remain reviewable.

The intended mix is unit-test heavy, with a smaller number of API and browser
journey tests. Coverage percentage is a signal, not the definition of quality.

## Required checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
npm audit
npm run secret:scan
npm run load:smoke -- <production-url>
```

No warning is ignored merely because the demo still runs.

## Documentation and claims

- Update architecture and README when behavior or boundaries change.
- Label generated, fallback, simulated, and proposed states accurately.
- Keep source owners, jurisdictions, review dates, and limitations visible.
- Do not claim clinical outcomes, message delivery, compliance, or offline
  support without evidence.

## References

- [Google Engineering Practices: Code Review](https://google.github.io/eng-practices/review/)
- [What to look for in a code review](https://google.github.io/eng-practices/review/reviewer/looking-for.html)
- [The standard of code review](https://google.github.io/eng-practices/review/reviewer/standard.html)
- [Small changes](https://google.github.io/eng-practices/review/developer/small-cls.html)
- [Software Engineering at Google: Unit Testing](https://abseil.io/resources/swe-book/html/ch12.html)
