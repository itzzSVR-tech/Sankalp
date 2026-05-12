# 🔐 ZK-Gated Token Faucet on Solana

> **Prove you're a verified Indian citizen using a Zero-Knowledge proof. Get 10 SPL tokens. No name. No UID. Nothing personal on-chain. Just cryptography doing the heavy lifting.**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Built on Solana](https://img.shields.io/badge/Built%20on-Solana-9945FF?logo=solana)](https://solana.com)
[![Anchor](https://img.shields.io/badge/Framework-Anchor-blue)](https://www.anchor-lang.com/)
[![Anon Aadhaar](https://img.shields.io/badge/ZK-Anon%20Aadhaar-green)](https://anon-aadhaar.pse.dev/)

---

## 📌 Table of Contents

- [What Is This?](#-what-is-this)
- [Why It Matters](#-why-it-matters)
- [How It Works](#-how-it-works)
- [Architecture](#-architecture)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [Running Tests](#-running-tests)
- [Deployment](#-deployment)
- [Team](#-team)
- [Roadmap](#-roadmap)
- [License](#-license)

---

## 🧵 What Is This?

The **ZK-Gated Token Faucet** is a Solana program that gates a token airdrop behind a Zero-Knowledge proof. Specifically:

- A user proves they are a **verified Indian citizen** using [Anon Aadhaar](https://anon-aadhaar.pse.dev/) — a ZK circuit built on top of the Indian Aadhaar system.
- The **Anchor program** on Solana verifies the proof, checks a nullifier (to prevent double-claims), and mints **10 SPL tokens** to the user's wallet.
- **Zero personal data** — no name, no UID, no biometric — ever touches the chain.

This is not just a faucet. It is a proof-of-concept for **ZK-based identity gating on Solana** — the same pattern can wrap any DeFi instruction: lending, governance, staking, airdrops.

---

## 💡 Why It Matters

| Problem | Solution |
|---|---|
| Sybil attacks on airdrops | One Aadhaar = one nullifier = one claim |
| KYC leaks personal data | ZK proof reveals nothing except "I am real" |
| DeFi has no identity layer | This is the identity rail |
| Anon Aadhaar is EVM-only | We bridged it to Solana for the first time |

Anon Aadhaar's official tooling only supports EVM chains. Bringing its **Groth16 BN254 ZK proof** into an **Anchor program on Solana** is the novel contribution of this project.

---

## ⚙️ How It Works

```
User scans Aadhaar QR (test mode)
        │
        ▼
WASM circuit generates Groth16 ZK proof in the browser
        │
        ▼
Frontend serializes proof + wallet address into instruction data
        │
        ▼
Anchor program receives the transaction
        │
        ├── 1. Recompute nullifier from public inputs
        ├── 2. Check NullifierPDA doesn't exist (one-claim-per-UID guard)
        ├── 3. Verify Groth16 proof against UIDAI public key
        ├── 4. Create NullifierPDA (mark as used)
        └── 5. Mint 10 SPL tokens to claimer's wallet ✅
```

### The Nullifier — Your Sybil Shield

A **nullifier** is a hash derived from your Aadhaar UID + the app's scope. We store this hash on-chain as a Program Derived Address (PDA).

- If the PDA **does not exist** → claim proceeds, PDA is created.
- If the PDA **already exists** → transaction is rejected with `AlreadyClaimed`.

Your UID never appears on-chain. The nullifier is a one-way hash — it proves you've claimed before without revealing who you are.

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Frontend (Next.js)                    │
│  ┌─────────────────────┐   ┌───────────────────────┐    │
│  │  Anon Aadhaar SDK   │   │  Solana Wallet Adapter │    │
│  │  (React Component)  │   │  (Phantom / Backpack)  │    │
│  └──────────┬──────────┘   └───────────┬───────────┘    │
│             │ ZK Proof                 │ Signed Tx        │
└─────────────┼──────────────────────────┼─────────────────┘
              │                          │
              ▼                          ▼
┌─────────────────────────────────────────────────────────┐
│              Anchor Program (On-Chain)                   │
│                                                          │
│  ┌──────────────┐  ┌─────────────────┐  ┌────────────┐  │
│  │ Groth16      │  │  NullifierPDA   │  │  SPL Mint  │  │
│  │ Verifier     │→ │  (Sybil Guard)  │→ │  (10 ZKFT) │  │
│  └──────────────┘  └─────────────────┘  └────────────┘  │
└─────────────────────────────────────────────────────────┘
```

### On-Chain Accounts

| Account | Type | Purpose |
|---|---|---|
| `FaucetState` | PDA | Stores mint authority, admin config |
| `NullifierPDA` | PDA | One per claim, keyed by nullifier hash |
| `MintAccount` | SPL Mint | The ZKFT token mint |
| `TokenAccount` | ATA | Claimer's Associated Token Account |

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **On-chain program** | [Anchor](https://www.anchor-lang.com/) (Rust) |
| **ZK Circuit** | [Anon Aadhaar](https://anon-aadhaar.pse.dev/) (Groth16 / BN254) |
| **ZK Runtime** | WASM (runs in browser, no server) |
| **Frontend** | Next.js + TypeScript |
| **Wallet** | Solana Wallet Adapter (Phantom, Backpack) |
| **Token Standard** | SPL Token |
| **Network** | Solana Devnet (Mainnet-ready) |
| **ZK Verifier (Rust)** | `groth16-solana` crate |

---

## 📁 Project Structure

```
zk-token-faucet/
├── programs/
│   └── faucet/
│       ├── src/
│       │   ├── lib.rs              # Anchor program entry point
│       │   ├── instructions/
│       │   │   ├── initialize.rs   # Set up faucet + mint
│       │   │   └── claim.rs        # ZK verify + nullifier + mint
│       │   ├── state/
│       │   │   ├── faucet_state.rs # FaucetState PDA struct
│       │   │   └── nullifier.rs    # NullifierPDA struct
│       │   ├── errors.rs           # Custom error codes
│       │   └── verifier/
│       │       └── groth16.rs      # Anon Aadhaar Groth16 verifier
│       └── Cargo.toml
├── app/
│   ├── pages/
│   │   └── index.tsx               # Main claim UI
│   ├── components/
│   │   ├── ProofGate.tsx           # Anon Aadhaar SDK wrapper
│   │   └── ClaimButton.tsx         # Wallet + tx submission
│   └── utils/
│       └── serialize.ts            # Proof → instruction data
├── tests/
│   └── faucet.ts                   # Anchor integration tests
├── keys/
│   └── anon_aadhaar_vk.bin         # Verifying key (from Anon Aadhaar)
├── Anchor.toml
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites

```bash
# Install Rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh

# Install Solana CLI
sh -c "$(curl -sSfL https://release.solana.com/stable/install)"

# Install Anchor
cargo install --git https://github.com/coral-xyz/anchor avm --locked
avm install latest && avm use latest

# Install Node dependencies
npm install
```

### Environment Setup

```bash
# Generate a local keypair for devnet
solana-keygen new --outfile ~/.config/solana/id.json

# Airdrop SOL on devnet
solana airdrop 2 --url devnet

# Confirm balance
solana balance --url devnet
```

### Clone & Install

```bash
git clone https://github.com/YOUR_HANDLE/zk-token-faucet.git
cd zk-token-faucet
npm install
```

### Build the Program

```bash
anchor build
```

### Run Locally

```bash
# Start the frontend
cd app && npm run dev
# Visit http://localhost:3000
```

> **Test Mode:** In development, Anon Aadhaar runs in test mode. Click "Generate Test Proof" — no real Aadhaar card needed. The WASM circuit uses a test keypair to generate a cryptographically valid proof.

---

## 🧪 Running Tests

```bash
# Run all Anchor tests against devnet
anchor test

# What the test suite covers:
# ✅ Valid proof → 10 tokens minted to wallet
# ❌ Duplicate nullifier → AlreadyClaimed error
# ❌ Invalid proof → ProofVerificationFailed error
# ❌ Tampered public inputs → ProofVerificationFailed error
```

---

## 🌐 Deployment

```bash
# Deploy to devnet
anchor deploy --provider.cluster devnet

# Note your Program ID and update Anchor.toml + lib.rs
# declare_id!("YOUR_PROGRAM_ID_HERE");

# Deploy frontend to Vercel
cd app && vercel --prod
```

---

## 👥 Team

Built at **Buildstation** — every Saturday & Sunday for 3 weeks.

| Role | Responsibility |
|---|---|
| **Anchor Dev** | On-chain program, PDA design, Groth16 verifier integration |
| **Frontend Dev** | Next.js UI, Anon Aadhaar SDK, wallet adapter |
| **ZK Researcher** | Proof format, verifying key extraction, test vectors |
| **DevOps + Demo** | Tests, deployment, demo recording, pitch |

---

## 🗺️ Roadmap

- [x] Anchor program with nullifier PDA
- [x] Anon Aadhaar ZK proof generation in browser
- [x] End-to-end claim flow on devnet
- [ ] Full on-chain Groth16 verifier (remove trusted signer)
- [ ] Mainnet deployment
- [ ] Multi-document support (DigiLocker, student ID)
- [ ] SDK: `useZKGate()` React hook for any Anchor program
- [ ] Admin dashboard (claim count, vault balance, pause/resume)

---

## ⚠️ Security Notes

- **Test mode proofs are NOT valid for mainnet.** The WASM circuit in test mode uses a development keypair, not the real UIDAI key.
- **Nullifiers are permanent.** Once a nullifier PDA is created on-chain, it cannot be deleted. This is intentional — it's the sybil guard.
- **Verifying key is public.** The `anon_aadhaar_vk.bin` file is the Anon Aadhaar circuit's public verifying key. It is not a secret.
- This program has **not been audited**. Do not use in production without a professional security review.

---

## 📄 License

MIT © itzzSVR-tech — Built at Buildstation 2026

---

> *"We didn't build a faucet. We built the identity rail."*