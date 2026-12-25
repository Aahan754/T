# Security model

## Prototype controls

- `/api/health` is the only unauthenticated endpoint.
- All other API requests require `Authorization: Bearer <JARVIS_API_TOKEN>`.
- The token is a Worker secret in production and a local environment variable during development.
- The frontend stores the token in tab-scoped session storage, never in source code.
- Request bodies are size-limited and validated server-side.
- SQL uses prepared statements/bindings.
- Audit events record task, reminder and device mutations without recording bearer tokens.
- Each registered device receives a cryptographically random 256-bit pairing token; only its SHA-256 hash is stored.
- The raw device token is returned once at registration and is not included in device-list responses.
- Local-agent heartbeat uses the per-device token and cannot use the dashboard's master API token.

## Not implemented yet

- Device-token rotation and revocation UI.
- Role-based authorization and approval workflow.
- Rate limiting and abuse monitoring.
- End-to-end encryption for future local-agent traffic.
- Fine-grained file/app permissions.
- Continuous local-agent service, task dispatch and engineering-tool execution beyond the fixed KiCad ERC/DRC checks and non-reactive RDKit descriptors.

Device heartbeat is the only enabled local-agent network action. KiCad checks are local-only, explicit CLI commands with fixed arguments, a timeout and no shell invocation. Do not enable tool execution or expose this prototype publicly until the remaining authorization, rate-limit, revocation and file/app permission controls are implemented. Keep the deployment private and use a strong random dashboard token.

## Human approval required

Future code modification, software installation, Git pushes, external communications, printer starts and physical hardware actions must require explicit approval. Printer and lab equipment must not be operated autonomously.
