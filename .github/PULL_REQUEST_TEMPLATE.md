## Summary

<!-- Briefly describe what changed and why. -->

## Checks

- [ ] `npm run quality:check` passes (DSP registry parity, command graph audit, SPL index, header hygiene, RT debug scan)
- [ ] Relevant targeted tests pass (C++ / JS / Playwright DAW suites)
- [ ] C++ changes compile cleanly with `-DS88_WERROR=ON` and match `.clang-format`
- [ ] Audio-thread changes preserve zero allocations (`s88rtcontract`) and finite multi-SR stability (`s88dspmatrix`)
- [ ] Song JSON/state changes preserve bit-identical round-trips (`s88stateroundtrip`)

## Screenshots / Audio Evidence (if applicable)

<!-- Attach screenshots or describe measured audio changes (SR, block size, dB delta). -->
