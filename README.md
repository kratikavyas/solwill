# SolWill 🛡️

An onchain dead man's switch on Solana. Check in now and then. If you go silent, your SOL passes to the people you love.

**Live app:** https://v0-solwill.vercel.app
**Program (devnet):** `5QyjXjweKPfaGmQw11ArWfg7vK59JJ9xcnQwJWiAhdPw`
**Explorer:** https://explorer.solana.com/address/5QyjXjweKPfaGmQw11ArWfg7vK59JJ9xcnQwJWiAhdPw?cluster=devnet
**Demo video:** (https://drive.google.com/drive/folders/124-Q2qOqtMtzEBIlnrMDmqdLlARVs1FZ)

## How it works
1. **Create** a will: a beneficiary address and a check-in window.
2. **Deposit** SOL into a program-owned vault (a PDA).
3. **Check in** to reset the timer.
4. If the window passes, **anyone can trigger the claim**, and funds go only to the saved beneficiary.

## Program
Anchor (Rust). Four instructions: `create`, `deposit`, `checkin`, `claim`.
Each owner has one will PDA (seeds: `"will"` + owner pubkey). Claim checks the Clock sysvar and the stored beneficiary.

## Stack
Anchor · Rust · Solana devnet · Next.js · TypeScript · Phantom wallet adapter

## Roadmap
SPL tokens · multiple beneficiaries · grace periods and alerts · guardian pause · proof-of-death attestations · Pollar social login for beneficiaries

## Run locally
npm install && npm run dev
