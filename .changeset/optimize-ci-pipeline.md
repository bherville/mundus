---
"core": patch
"cli": patch
"desktop-backend": patch
---

Optimize the CI pipeline structure and local Go test targets to significantly reduce wall-clock execution times.
- Integrate `gotestsum` directly into `project.json` test targets for `core`, `cli`, and `desktop-backend` to generate JUnit report XMLs in one pass and avoid running test suites twice.
- Decouple compilation builds (`build-linux` and `build-windows`) from security scanning jobs to enable concurrent execution.
- Restructure the stages in `.gitlab-ci.yml` so that SAST and secret scanning run in parallel with the test and lint stages.
- Implement a dynamic base commit fetch mechanism using shallow clones (`GIT_DEPTH: 1` globally) to eliminate full 400MB checkout overheads on every job.
- Separate the Go compiler cache from the Nx cache to prevent unnecessary cache invalidation.
- Enable `interruptible` and pipeline auto-cancellation on new commits.
