# Crowdfund DApp

A Web3 crowdfunding platform scaffold using Hardhat, Solidity, and a React + Ethers frontend.

## Structure

- `contracts/` - Solidity smart contract
- `scripts/` - deployment script
- `test/` - Hardhat tests
- `frontend/` - React + Vite frontend

## Compliance features

- Admin account can freeze/unfreeze user accounts
- Admin account can freeze/unfreeze a campaign
- Admin account can reverse specific pledges before a campaign is claimed
- Admin account can mark investors as retail or sophisticated
- Retail investors are capped at `retailAnnualCap` per 12-month period
- Deploying account becomes the initial admin

## Setup

1. Install root Hardhat dependencies:

```bash
cd /workspace
npm install
```

2. Install frontend dependencies:

```bash
cd frontend
npm install
```

## Run

Start Hardhat node:

```bash
npm run node
```

Deploy contract:

```bash
npm run deploy
```

Run frontend:

```bash
cd frontend
npm run dev
```

## Test

```bash
npm test
```
