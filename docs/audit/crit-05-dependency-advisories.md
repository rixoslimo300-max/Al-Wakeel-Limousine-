# CRIT-05: dependency advisories, classified

Command: `bun audit` (bun 1.5.0, `bun.lock`), run 2026-12-20.
Result: **58 vulnerabilities — 2 critical, 39 high, 16 moderate, 1 low.**
`npm audit` over `package-lock.json` reports a narrower 23 (1 critical, 6 high)
because the two lockfiles resolve different trees; bun's number is the one to
work from.

Nothing was upgraded in this batch.

## Where the critical and high advisories live

| Advisory group | Severity | Dependency path | Ships to production? |
| --- | --- | --- | --- |
| `tar` (29 high, 1 critical) | crit/high | `firebase-tools > tar` | No. `firebase-tools` is a devDependency: the Firebase CLI, run by hand and by CI only. |
| `cross-spawn` (2 high, 1 critical) | crit/high | `firebase-tools > cross-spawn` | No, same CLI tree. |
| `basic-ftp` (1 high) | high | `firebase-tools > proxy-agent > pac-proxy-agent > get-uri > basic-ftp` | No, same CLI tree. |
| `zod` (1 high) | high | `firebase-tools > @modelcontextprotocol/sdk > zod` | No, same CLI tree. |
| `websocket-driver` (5 high) | high | `firebase > @firebase/database > faye-websocket > websocket-driver` | No. The app uses Firestore only; `grep` finds neither `websocket-driver` nor `faye-websocket` in `dist/assets/*.js`. |
| `@grpc/grpc-js` (1 high) | high | `firebase > @grpc/grpc-js` | No. Only the Firestore settings field name `grpcFlowControlWindow` appears in the built bundle; the Node gRPC transport itself is not bundled. |

## Conclusion

Both critical advisories and every high advisory sit either in the Firebase CLI
(a developer tool, never deployed) or in Node-only branches of the Firebase SDK
that the browser bundle does not include. No critical or high advisory is
reachable from the deployed site or from the booking Worker.

Moderate and low advisories: `glob`, `minimatch`, `uuid`, `csv-parse`,
`stream-json`, `@opentelemetry/core` — all in the same CLI tree.

## What a fix would cost

`firebase-tools` is pinned at `^14.12.0` and the audit's only offered fix is
`firebase-tools@16.0.1`, a major upgrade. That upgrade should be done on its own,
with the emulator and rules workflows green, not folded into a security batch.
