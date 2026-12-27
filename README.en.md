# Vector Lab · PBL4

[**Open the interactive report**](https://pbl4.luongduytoan.io.vn/?lang=en) · [Tiếng Việt](README.md)

Can a legal search engine still retrieve the right passage when a storage node goes offline? Follow one question through the distributed vector database, simulate failures and compare the outcomes with the team’s measurements.

## Explore

- [Introduction](https://pbl4.luongduytoan.io.vn/?lang=en) — select a component, step through the animated query and compare outage measurements.
- [Overview](https://pbl4.luongduytoan.io.vn/?lang=en#/toan-canh/overview/1) — follow ten hops from Mai’s browser to storage and back in 2D or 3D.
- [Scenarios](https://pbl4.luongduytoan.io.vn/?lang=en#/tinh-huong/offline/1) — try eight experiments covering routing, availability, recovery, caching and GPU queues.
- [Scaling](https://pbl4.luongduytoan.io.vn/?scale=1&lang=en) — explore the proposed AWS deployment and [five directions for future work](https://pbl4.luongduytoan.io.vn/?scale=1&view=roadmap&lang=en).

The language switch remembers your preference in the browser. This public presentation runs entirely in the browser and has no connection to the live cluster or its management tools.

## V4 experiment

On 27 December 2026, three storage processes ran on one host with 371,288 vectors, 1,024 dimensions, 16 clusters and two copies per vector. The team ran 20 questions sequentially against the Coordinator in each state, probing eight clusters for up to nine passages per search.

| State | Readable clusters | Queries reaching all eight clusters | Queries with the target in the top nine |
|---|---:|---:|---:|
| All online | 16/16 | 20/20 | 20/20 |
| N2 stopped | 16/16 | 20/20 | 20/20 |
| N2 and N3 stopped | 11/16 | 3/20 | 17/20 |
| All stopped | 0/16 | 0/20 | 0/20 |

With all nodes offline, every query returned HTTP 503. These measurements cover passage retrieval on the test set. The six-node AWS model is a proposed deployment.

## Project

**Building a fault-tolerant, recoverable distributed infrastructure for a vector database**<br>
PBL4 · Operating Systems and Computer Networks<br>
Faculty of Electronics and Artificial Intelligence, The University of Danang – University of Science and Technology<br>
Supervised by **Dr. Phạm Minh Tuấn**

- Nguyễn Anh Hoàng — storage, HNSW indexes and recovery
- Phan Tấn Sơn — coordination, routing and distributed search
- Lương Duy Toàn — web, legal data, embedding and infrastructure

## Development and delivery

Use Node.js 24 and pnpm 10.17.1. The frontend uses React, TypeScript, Vite, Canvas and Three.js.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Run `pnpm check` for tests, type checking and a production build. Run `pnpm preview` to serve the result locally.

Cloudflare Workers Builds monitors `main`. Each push installs dependencies using the lockfile, runs `pnpm check` and deploys the static files in `dist/` via `pnpm exec wrangler deploy` on success. The Git connection, deployment credentials and route are managed in Cloudflare.

The university logo comes from the team’s report cover. Infrastructure diagrams use [AWS Architecture Icons](https://aws.amazon.com/architecture/icons/).
