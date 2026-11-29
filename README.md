# SolWill 🛡️

An onchain dead man's switch on Solana. Check in now and then. If you go silent, your SOL passes to the people you love.

🔗 **Live app:** https://v0-solwill.vercel.app
🐦 **Post:** https://x.com/kratika1324/status/2126934183503388910?a=KSx6fCKXVaiWNXEzUjo&s=20
🎥 **Demo video:** [Watch on Google Drive](https://drive.google.com/drive/folders/124-Q2qOqtMtzEBIlnrMDmqdLlARVs1FZ)
⛓️ **Program (devnet):** `5QyjXjweKPfaGmQw11ArWfg7vK59JJ9xcnQwJWiAhdPw`
🔍 **Explorer:** [View on Solana Explorer](https://explorer.solana.com/address/5QyjXjweKPfaGmQw11ArWfg7vK59JJ9xcnQwJWiAhdPw?cluster=devnet)
<img width="2814" height="1576" alt="E0E9CFDF-F3FD-4308-9AE0-DB1E1BE4AFB8" src="https://github.com/user-attachments/assets/4ad0759c-ebee-43eb-a2ca-60d91ed35017" />
<img width="2814" height="1576" alt="6706F150-69A2-40D4-B659-AB159E8D2A24" src="https://github.com/user-attachments/assets/f883e301-7714-4092-9154-8589ea1bba11" />
<img width="2814" height="1576" alt="309B6846-D257-4F21-8258-921A9CA5BA38" src="https://github.com/user-attachments/assets/826ec1c4-fb96-4e4c-87f0-1bbdd417c490" />

## The problem
Crypto is lost forever when holders die or lose access. Inheritance today means lawyers, cold multisigs, or handing over seed phrases.

## How it works
1. **Create** a will: a beneficiary address and a check-in window.
2. **Deposit** SOL into a program-owned vault (a PDA).
3. **Check in** to reset the timer.
4. If the window passes, **anyone can trigger the claim**, and funds go only to the saved beneficiary.

## Why Solana
A dead man's switch only works if check-ins are nearly free and fast. Solana fees are a fraction of a cent, so short windows and frequent check-ins are practical. PDAs let the program itself hold the vault, so no person or server holds the funds, and the Clock sysvar enforces the deadline onchain.

## Who it's for
Individual crypto holders with no practical inheritance path. We'd start in India, where solo holders rarely have multisig or legal inheritance setups, then expand.

## Program
Anchor (Rust). Four instructions: `create`, `deposit`, `checkin`, `claim`.
Each owner has one will PDA (seeds: `"will"` + owner pubkey). Claim checks the Clock sysvar and the stored beneficiary.

## Try it
1. Open the live app and connect Phantom set to **Devnet**.
2. Create a will with a 60-second window.
3. Deposit 0.1 SOL, then click "I'm alive".
4. Wait 60 seconds and trigger the claim.

## Roadmap
SPL tokens · multiple beneficiaries · grace periods and alerts · guardian pause · proof-of-death attestations · Pollar social login for beneficiaries

## Stack
Anchor · Rust · Solana devnet · Next.js · TypeScript · Phantom wallet adapter

## Run locally
```bash
npm install && npm run dev
```
