# Faveri — Arc Hackathon Checkpoint 2

Faveri is becoming a launch terminal for Arc USDC workflows: a user chooses a useful contract kit, checks whether the route is ready, launches from their wallet, and leaves with a verifiable onchain receipt and a working contract page.

## Checkpoint Focus

Checkpoint 2 adds two connected product layers around the existing Arc contracts:

1. **Launch Preflight** turns wallet, network, USDC, allowance, and Gateway state into a clear go/no-go check before the user signs a deployment.
2. **Settlement Route + Launch Receipt** explains how funds move for the selected kit and records what actually happened after confirmation.

The Solidity contracts, registry deployment model, Gateway console, analytics, and generated contract pages remain intact.

## Arc Kits

### USDC Tip Jar

The user deploys a receiving contract first. No USDC approval or deposit is required during launch. Afterward, the generated page can receive USDC tips and lets the owner withdraw collected funds.

### USDC Mini Escrow

The creator chooses a reward, worker mode, and deadline. Preflight checks wallet USDC and registry allowance. If allowance is missing, Faveri requests approval for the configured reward. Deployment then creates the escrow and moves that reward into the new contract.

The post-launch lifecycle remains proof submission, creator approval, and worker claim.

## Launch Preflight

The Arc preflight reads live state through viem:

- connected wallet and selected chain,
- registry and USDC configuration,
- Arc transaction balance,
- ERC20 USDC balance,
- USDC allowance to the registry,
- Gateway domain, token support, total balance, and available unified balance when configured.

Continue stays disabled until every critical deployment check passes. Gateway is informative and optional, so a temporary Gateway read failure does not block a direct Arc contract launch.

Recovery states are built into the same surface:

- loading while checks run,
- explicit missing-config messages,
- wrong-network switch action,
- insufficient balance or allowance guidance,
- failed RPC check with Retry,
- pending wallet confirmation,
- failed approval or deployment feedback.

## Settlement Route

Faveri describes the real route used by the selected kit:

```text
USDC Tip Jar
wallet → new USDC receiving contract

USDC Mini Escrow
wallet USDC → registry → new escrow
```

Circle Gateway is a separate optional settlement-liquidity route. Existing unified balance is shown in preflight when readable, while the receipt states clearly whether Gateway was used. The current deployment flow does not route escrow funding through Gateway.

## Launch Receipt

After confirmation, the receipt records:

- kit name,
- deployed contract address,
- deployment transaction hash,
- ArcScan transaction and address links,
- the settlement route,
- USDC approval/funding steps used,
- Gateway usage status,
- generated contract-page link,
- confirmed block timestamp.

This makes each launch understandable during the flow and independently verifiable after it.

## Current Circle Scope

Implemented today:

- Arc Testnet contract deployment,
- ERC20 USDC Tip Jar,
- ERC20 USDC Mini Escrow,
- exact-reward registry approval flow,
- Circle Gateway approve/deposit console,
- Gateway unified-balance reads,
- onchain aggregate analytics,
- generated contract management pages.

Planned, not yet implemented:

- CCTP funding into Arc,
- x402 or nanopayment flows.

## Review Flow

1. Open `https://faveri-web.vercel.app/arc`.
2. Connect a wallet on Arc Testnet.
3. Select USDC Tip Jar or USDC Mini Escrow.
4. Configure the kit and choose **Review launch**.
5. Inspect balances, Gateway status, allowance, route steps, and warnings.
6. For escrow, approve the exact reward if prompted.
7. Continue when the route is clear and confirm deployment.
8. Open the ArcScan links and generated contract page from the Launch Receipt.
9. Use the generated page to continue the real contract workflow.

## Verification

Run the complete project checks:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Arc Testnet registry:

```text
0xDb5C8D18c67C5d4E00563E82150E1FD9E9ae8b9D
```

The contracts remain user-owned. Faveri provides the route, checks, and control surface; ownership and settlement rules stay onchain.
