"use client";

import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ExternalLink,
  LoaderCircle,
  RefreshCw,
  Route,
  ShieldAlert,
  WalletCards
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { type Address, type Hash } from "viem";
import { useAccount, useChainId, usePublicClient, useSwitchChain } from "wagmi";
import { arcTestnet, explorerLink } from "@/lib/chains";
import {
  ARC_GATEWAY_DOMAIN,
  erc20Abi,
  gatewayWalletAbi,
  resolveGatewayWalletAddress,
  USDC_DECIMALS
} from "@/lib/circle";
import { formatToken, shortAddress } from "@/lib/format";
import type { TemplateInfo, TemplateSlug } from "@/lib/templates";
import { useContractTx } from "@/lib/useContractTx";
import { ConnectWallet } from "@/components/ConnectWallet";

type LoadState = "idle" | "loading" | "ready" | "error";

type PreflightSnapshot = {
  nativeBalance?: bigint;
  walletUsdc?: bigint;
  registryAllowance?: bigint;
  gatewayTotal?: bigint;
  gatewayAvailable?: bigint;
  gatewayDomain?: number;
  gatewaySupported?: boolean;
  gatewayError?: string;
};

export type ArcSettlementContext = {
  approvalHash?: Hash;
  gatewayStep: string;
  settlementRoute: string;
  usdcSteps: string[];
};

type ArcLaunchPreflightProps = {
  formError?: string;
  isLaunching: boolean;
  kit: TemplateInfo;
  launchError?: string;
  onBack: () => void;
  onContinue: (context: ArcSettlementContext) => Promise<void>;
  registryAddress?: Address;
  rewardAmount?: bigint;
  usdcAddress?: Address;
};

export function ArcLaunchPreflight({
  formError,
  isLaunching,
  kit,
  launchError,
  onBack,
  onContinue,
  registryAddress,
  rewardAmount = 0n,
  usdcAddress
}: ArcLaunchPreflightProps) {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const publicClient = usePublicClient();
  const { switchChainAsync } = useSwitchChain();
  const gatewayAddress = resolveGatewayWalletAddress(chainId === 31337 ? chainId : arcTestnet.id);
  const { runTx, error: approvalError, isPending: isApproving, setError: setApprovalError } = useContractTx();
  const [loadState, setLoadState] = useState<LoadState>("idle");
  const [readError, setReadError] = useState<string>();
  const [snapshot, setSnapshot] = useState<PreflightSnapshot>({});
  const [approvalHash, setApprovalHash] = useState<Hash>();
  const isEscrow = kit.slug === "usdc-mini-escrow";
  const onArcRoute = chainId === arcTestnet.id || chainId === 31337;
  const nativeSymbol = chainId === 31337 ? "ETH" : "USDC";

  const refresh = useCallback(async () => {
    setReadError(undefined);
    setApprovalError(undefined);

    if (!isConnected || !address || !onArcRoute || !registryAddress || !usdcAddress || !publicClient) {
      setSnapshot({});
      setLoadState("ready");
      return;
    }

    setLoadState("loading");

    try {
      const nativeBalance = await publicClient.getBalance({ address });
      const next: PreflightSnapshot = { nativeBalance };

      if (chainId === arcTestnet.id) {
        if (gatewayAddress) {
          const [walletUsdc, registryAllowance, gatewayTotal, gatewayAvailable, gatewayDomain, gatewaySupported] =
            await publicClient.multicall({
              allowFailure: true,
              contracts: [
                { address: usdcAddress, abi: erc20Abi, functionName: "balanceOf", args: [address] },
                { address: usdcAddress, abi: erc20Abi, functionName: "allowance", args: [address, registryAddress] },
                { address: gatewayAddress, abi: gatewayWalletAbi, functionName: "totalBalance", args: [usdcAddress, address] },
                { address: gatewayAddress, abi: gatewayWalletAbi, functionName: "availableBalance", args: [usdcAddress, address] },
                { address: gatewayAddress, abi: gatewayWalletAbi, functionName: "domain" },
                { address: gatewayAddress, abi: gatewayWalletAbi, functionName: "isTokenSupported", args: [usdcAddress] }
              ]
            });

          if (walletUsdc.status === "failure" || registryAllowance.status === "failure") {
            throw new Error("Arc wallet multicall returned an incomplete result.");
          }

          next.walletUsdc = walletUsdc.result;
          next.registryAllowance = registryAllowance.result;

          if (
            gatewayTotal.status === "failure" ||
            gatewayAvailable.status === "failure" ||
            gatewayDomain.status === "failure" ||
            gatewaySupported.status === "failure"
          ) {
            next.gatewayError = "Gateway balance is temporarily unavailable. Launch can continue without it.";
          } else {
            next.gatewayTotal = gatewayTotal.result;
            next.gatewayAvailable = gatewayAvailable.result;
            next.gatewayDomain = Number(gatewayDomain.result);
            next.gatewaySupported = Boolean(gatewaySupported.result);
          }
        } else {
          const [walletUsdc, registryAllowance] = await publicClient.multicall({
            allowFailure: true,
            contracts: [
              { address: usdcAddress, abi: erc20Abi, functionName: "balanceOf", args: [address] },
              { address: usdcAddress, abi: erc20Abi, functionName: "allowance", args: [address, registryAddress] }
            ]
          });

          if (walletUsdc.status === "failure" || registryAllowance.status === "failure") {
            throw new Error("Arc wallet multicall returned an incomplete result.");
          }

          next.walletUsdc = walletUsdc.result;
          next.registryAllowance = registryAllowance.result;
        }
      } else {
        const [walletUsdc, registryAllowance] = await Promise.all([
          publicClient.readContract({
            address: usdcAddress,
            abi: erc20Abi,
            functionName: "balanceOf",
            args: [address]
          }),
          publicClient.readContract({
            address: usdcAddress,
            abi: erc20Abi,
            functionName: "allowance",
            args: [address, registryAddress]
          })
        ]);

        next.walletUsdc = walletUsdc as bigint;
        next.registryAllowance = registryAllowance as bigint;
      }

      if (gatewayAddress && chainId !== arcTestnet.id) {
        try {
          const [gatewayTotal, gatewayAvailable, gatewayDomain, gatewaySupported] = await Promise.all([
            publicClient.readContract({
              address: gatewayAddress,
              abi: gatewayWalletAbi,
              functionName: "totalBalance",
              args: [usdcAddress, address]
            }),
            publicClient.readContract({
              address: gatewayAddress,
              abi: gatewayWalletAbi,
              functionName: "availableBalance",
              args: [usdcAddress, address]
            }),
            publicClient.readContract({
              address: gatewayAddress,
              abi: gatewayWalletAbi,
              functionName: "domain"
            }),
            publicClient.readContract({
              address: gatewayAddress,
              abi: gatewayWalletAbi,
              functionName: "isTokenSupported",
              args: [usdcAddress]
            })
          ]);

          next.gatewayTotal = gatewayTotal as bigint;
          next.gatewayAvailable = gatewayAvailable as bigint;
          next.gatewayDomain = Number(gatewayDomain);
          next.gatewaySupported = Boolean(gatewaySupported);
        } catch {
          next.gatewayError = "Gateway balance is temporarily unavailable. Launch can continue without it.";
        }
      }

      setSnapshot(next);
      setLoadState("ready");
    } catch {
      setSnapshot({});
      setReadError("Arc balances could not be read. Check the RPC connection, then retry.");
      setLoadState("error");
    }
  }, [address, chainId, gatewayAddress, isConnected, onArcRoute, publicClient, registryAddress, setApprovalError, usdcAddress]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const walletCoversReward = !isEscrow || (snapshot.walletUsdc !== undefined && snapshot.walletUsdc >= rewardAmount);
  const allowanceCoversReward =
    !isEscrow || (snapshot.registryAllowance !== undefined && snapshot.registryAllowance >= rewardAmount);
  const hasArcBalance = snapshot.nativeBalance !== undefined && snapshot.nativeBalance > 0n;

  const criticalChecks = useMemo(
    () => [
      {
        label: "Wallet connected",
        detail: address ? shortAddress(address) : "Connect your wallet from the navigation.",
        passed: Boolean(isConnected && address)
      },
      {
        label: "Arc launch network selected",
        detail: chainId === 31337 ? "Local Hardhat route" : onArcRoute ? "Arc Testnet · chain 5042002" : "Switch networks before reading launch balances.",
        passed: onArcRoute
      },
      {
        label: "Launch contracts configured",
        detail: registryAddress && usdcAddress ? "Registry and USDC addresses found." : "Production environment variables are missing.",
        passed: Boolean(registryAddress && usdcAddress)
      },
      {
        label: "Launch details valid",
        detail: formError ?? "The kit parameters are ready.",
        passed: !formError
      },
      {
        label: "Arc transaction balance",
        detail: hasArcBalance ? "Wallet can pay the Arc transaction fee." : "Add Arc Testnet gas balance, then retry.",
        passed: hasArcBalance
      },
      {
        label: isEscrow ? "USDC reward covered" : "USDC funding",
        detail: isEscrow
          ? walletCoversReward
            ? `${formatToken(rewardAmount, USDC_DECIMALS)} USDC is available for the reward.`
            : "Wallet USDC is below the configured escrow reward."
          : "No USDC is moved during Tip Jar deployment.",
        passed: walletCoversReward
      },
      {
        label: "Registry allowance",
        detail: isEscrow
          ? allowanceCoversReward
            ? "The registry can move the configured reward into the new escrow."
            : "Approve only the configured reward before launch."
          : "Not required for Tip Jar deployment.",
        passed: allowanceCoversReward
      }
    ],
    [
      address,
      allowanceCoversReward,
      formError,
      hasArcBalance,
      isConnected,
      isEscrow,
      chainId,
      onArcRoute,
      registryAddress,
      rewardAmount,
      usdcAddress,
      walletCoversReward
    ]
  );

  const readsReady = loadState === "ready";
  const criticalChecksPass = readsReady && criticalChecks.every((check) => check.passed);
  const canApprove =
    isEscrow &&
    readsReady &&
    Boolean(address && onArcRoute && registryAddress && usdcAddress && walletCoversReward && hasArcBalance) &&
    !allowanceCoversReward;

  async function approveReward() {
    if (!canApprove || !usdcAddress || !registryAddress) {
      return;
    }

    try {
      const result = await runTx({
        address: usdcAddress,
        abi: erc20Abi,
        functionName: "approve",
        args: [registryAddress, rewardAmount]
      });
      setApprovalHash(result.hash);
      await refresh();
    } catch {
      // useContractTx exposes the wallet error in the panel.
    }
  }

  async function continueLaunch() {
    if (!criticalChecksPass) {
      return;
    }

    const hasGatewayBalance = (snapshot.gatewayTotal ?? 0n) > 0n || (snapshot.gatewayAvailable ?? 0n) > 0n;
    const usdcSteps = isEscrow
      ? [
          approvalHash ? "Approved the exact escrow reward to the registry" : "Used an existing registry allowance",
          "Move the reward from the wallet into the new escrow during deployment"
        ]
      : ["Deploy the receiving contract", "Accept USDC tips after launch"];

    await onContinue({
      approvalHash,
      gatewayStep: hasGatewayBalance
        ? "Existing Gateway unified balance detected; it was not used for this launch"
        : "Gateway was not used for this launch",
      settlementRoute: isEscrow ? "Wallet USDC → registry → new escrow" : "Wallet → new USDC receiving contract",
      usdcSteps
    });
  }

  const gatewayStatus = !onArcRoute
    ? "Checked after network switch"
    : !gatewayAddress
    ? "Not configured"
    : snapshot.gatewayError
      ? "Temporarily unavailable"
      : snapshot.gatewaySupported && snapshot.gatewayDomain === ARC_GATEWAY_DOMAIN
        ? `${formatToken(snapshot.gatewayAvailable, USDC_DECIMALS)} USDC available`
        : loadState === "loading"
          ? "Reading unified balance"
          : "No confirmed balance";
  const disconnectedValue = "Connect to check";

  return (
    <section className="launch-preflight overflow-hidden rounded-[28px] bg-[#151714] text-[#f8f6ef]">
      <div className="border-b border-white/10 px-5 py-5 sm:px-6">
        <button
          className="inline-flex items-center gap-2 text-sm text-white/70 transition-colors hover:text-white"
          onClick={onBack}
          type="button"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Edit launch
        </button>
        <div className="mt-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#aeb8aa]">Launch preflight</p>
            <h3 className="mt-2 max-w-[14ch] text-4xl font-semibold leading-none tracking-[-0.035em]">
              Clear the route before signing.
            </h3>
          </div>
          <div className="flex items-center gap-2 text-sm text-white/72">
            <Route className="h-4 w-4 text-[#b7d8b8]" aria-hidden="true" />
            Arc · {kit.title}
          </div>
        </div>
      </div>

      <div className="grid border-b border-white/10 sm:grid-cols-2">
        <PreflightMetric
          label="Arc wallet balance"
          loading={loadState === "loading"}
          value={!isConnected ? disconnectedValue : snapshot.nativeBalance === undefined ? "Not read" : `${formatToken(snapshot.nativeBalance, 18)} ${nativeSymbol}`}
        />
        <PreflightMetric
          label="USDC token balance"
          loading={loadState === "loading"}
          value={!isConnected ? disconnectedValue : snapshot.walletUsdc === undefined ? "Not read" : `${formatToken(snapshot.walletUsdc, USDC_DECIMALS)} USDC`}
        />
        <PreflightMetric label="Gateway / unified" loading={loadState === "loading"} value={!isConnected ? disconnectedValue : gatewayStatus} />
        <PreflightMetric
          label="Registry allowance"
          loading={loadState === "loading"}
          value={
            isEscrow
              ? !isConnected
                ? disconnectedValue
                : snapshot.registryAllowance === undefined
                ? "Not read"
                : `${formatToken(snapshot.registryAllowance, USDC_DECIMALS)} USDC`
              : "Not required"
          }
        />
      </div>

      <div className="grid gap-7 px-5 py-6 sm:px-6 lg:grid-cols-[1.08fr_0.92fr]">
        <div>
          <div className="flex items-center justify-between gap-4">
            <h4 className="text-sm font-semibold">Critical checks</h4>
            <button
              className="inline-flex items-center gap-2 text-xs text-white/64 transition-colors hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              disabled={loadState === "loading"}
              onClick={refresh}
              type="button"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadState === "loading" ? "animate-spin" : ""}`} aria-hidden="true" />
              Retry checks
            </button>
          </div>
          {isConnected ? (
            <div className="mt-3 divide-y divide-white/10">
              {criticalChecks.map((check) => (
                <CheckRow key={check.label} {...check} loading={loadState === "loading"} />
              ))}
            </div>
          ) : (
            <div className="mt-3 divide-y divide-white/10">
              <NeutralCheck label="Network and transaction balance" detail="Confirm Arc Testnet and enough balance for the deployment transaction." />
              <NeutralCheck label="USDC balance" detail={isEscrow ? "Confirm the wallet can cover the configured escrow reward." : "Tip Jar launch does not move USDC."} />
              <NeutralCheck label="Allowance" detail={isEscrow ? "Request only the exact reward allowance if it is missing." : "No allowance is required to launch a Tip Jar."} />
              <NeutralCheck label="Gateway signal" detail="Read unified balance when available. Gateway remains optional for this launch." />
            </div>
          )}
        </div>

        <div>
          <h4 className="text-sm font-semibold">Expected route</h4>
          <ol className="mt-3 space-y-3">
            {(isEscrow
              ? [
                  allowanceCoversReward ? "Use the ready USDC allowance" : "Approve the exact USDC reward",
                  "Sign the Arc deployment",
                  "Lock the reward in the generated escrow"
                ]
              : ["Sign the Arc deployment", "Open the generated contract page", "Share the Tip Jar to receive USDC"]
            ).map((step, index) => (
              <li className="flex gap-3 text-sm leading-5 text-white/72" key={step}>
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white/10 font-mono text-[10px] text-white">
                  {index + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>

          <div className="mt-5 border-t border-white/10 pt-4 text-xs leading-5 text-white/58">
            {isEscrow
              ? "The reward leaves your wallet during deployment and stays locked by the escrow rules."
              : "Launching creates the receiving contract. It does not deposit or approve USDC."}
            <span className="mt-2 block">Gateway is optional and does not fund this launch.</span>
          </div>
        </div>
      </div>

      {(readError || approvalError || launchError || snapshot.gatewayError) && (
        <div className="mx-5 mb-5 flex gap-3 rounded-[14px] bg-[#482823] px-4 py-3 text-sm leading-5 text-[#ffe0d7] sm:mx-6">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{launchError ?? approvalError ?? readError ?? snapshot.gatewayError}</span>
        </div>
      )}

      {!onArcRoute && isConnected && (
        <div className="mx-5 mb-5 flex flex-col gap-3 rounded-[14px] bg-[#3b3421] px-4 py-3 text-sm text-[#fff0bf] sm:mx-6 sm:flex-row sm:items-center sm:justify-between">
          <span>Arc checks are paused until the wallet is on Arc Testnet.</span>
          <button
            className="route-button-secondary bg-white/90"
            onClick={() => switchChainAsync({ chainId: arcTestnet.id })}
            type="button"
          >
            Switch to Arc
          </button>
        </div>
      )}

      <div className="flex flex-col gap-3 border-t border-white/10 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="text-xs leading-5 text-white/58">
          {!isConnected
            ? "Nothing has been requested from your wallet yet. Connect now to run the final live checks."
            : launchError
            ? "The last attempt did not complete. Review the message and retry when ready."
            : criticalChecksPass
              ? "Route clear. The next signature deploys the contract."
              : "Resolve the marked checks to continue."}
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          {!isConnected && <ConnectWallet label="Connect for final checks" variant="preflight" />}
          {canApprove && (
            <button
              className="route-button-secondary bg-white text-[#171714]"
              disabled={isApproving}
              onClick={approveReward}
              type="button"
            >
              <WalletCards className="h-4 w-4" aria-hidden="true" />
              {isApproving ? "Waiting for approval" : `Approve ${formatToken(rewardAmount, USDC_DECIMALS)} USDC`}
            </button>
          )}
          <button
            className="route-button-primary bg-[#d8f0d4] px-5 text-[#162018] hover:bg-[#e4f6e1]"
            disabled={!criticalChecksPass || isLaunching || isApproving}
            onClick={continueLaunch}
            hidden={!isConnected}
            type="button"
          >
            {isLaunching ? (
              <>
                <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                Waiting for launch
              </>
            ) : (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                {launchError ? "Retry launch" : "Continue to launch"}
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}

function NeutralCheck({ detail, label }: { detail: string; label: string }) {
  return (
    <div className="flex gap-3 py-3 first:pt-0 last:pb-0">
      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#b7d8b8]" aria-hidden="true" />
      <div>
        <p className="text-sm font-medium text-white">{label}</p>
        <p className="mt-1 text-xs leading-5 text-white/52">{detail}</p>
      </div>
    </div>
  );
}

function PreflightMetric({ label, loading, value }: { label: string; loading: boolean; value: string }) {
  return (
    <div className="min-h-28 border-b border-white/10 px-5 py-5 last:border-b-0 sm:border-b-0 sm:px-6 sm:odd:border-r sm:[&:nth-child(-n+2)]:border-b">
      <p className="text-xs text-white/48">{label}</p>
      <div className="mt-3 flex items-center gap-2 font-mono text-lg text-white">
        {loading && <LoaderCircle className="h-4 w-4 animate-spin text-[#b7d8b8]" aria-hidden="true" />}
        <span>{loading ? "Checking" : value}</span>
      </div>
    </div>
  );
}

function CheckRow({ detail, label, loading, passed }: { detail: string; label: string; loading: boolean; passed: boolean }) {
  return (
    <div className="flex gap-3 py-3 first:pt-0 last:pb-0">
      {loading ? (
        <LoaderCircle className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-white/48" aria-hidden="true" />
      ) : passed ? (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#b7d8b8]" aria-hidden="true" />
      ) : (
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#f1bd86]" aria-hidden="true" />
      )}
      <div>
        <p className="text-sm font-medium text-white">{label}</p>
        <p className="mt-1 text-xs leading-5 text-white/52">{detail}</p>
      </div>
    </div>
  );
}

type LaunchReceiptProps = {
  address: Address;
  chainId: number;
  context: ArcSettlementContext;
  hash: Hash;
  kit: TemplateInfo;
  owner: Address;
  timestamp: number;
};

export function LaunchReceipt({ address, chainId, context, hash, kit, owner, timestamp }: LaunchReceiptProps) {
  const contractPage = `/contract/${address}?template=${kit.slug}`;
  const transactionUrl = explorerLink(chainId, hash, "tx");
  const contractUrl = explorerLink(chainId, address);
  const chainName = chainId === arcTestnet.id ? "Arc Testnet" : chainId === 31337 ? "Local Hardhat" : `Chain ${chainId}`;

  return (
    <section className="launch-receipt overflow-hidden rounded-[28px] bg-[#e2f0df] text-[#171714]">
      <div className="flex flex-col justify-between gap-5 border-b border-[#171714]/10 px-5 py-6 sm:flex-row sm:items-start sm:px-6">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-[#31593e]">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Launch receipt
          </div>
          <h3 className="mt-3 max-w-[12ch] text-4xl font-semibold leading-none tracking-[-0.035em]">Launch confirmed on Arc.</h3>
        </div>
        <div className="flex flex-wrap gap-2 sm:justify-end">
          <span className="w-fit rounded-full bg-white/65 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#31593e]">
            User-owned
          </span>
          <span className="w-fit rounded-full bg-[#171714] px-3 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-white">
            Confirmed
          </span>
        </div>
      </div>

      <dl className="divide-y divide-[#171714]/10 px-5 sm:px-6">
        <ReceiptRow label="Kit" value={kit.title} />
        <ReceiptRow label="Chain" value={chainName} />
        <ReceiptRow label="Owner / deployer" value={owner} mono />
        <ReceiptRow label="Contract" value={address} mono link={contractUrl} />
        <ReceiptRow label="Deployment transaction" value={hash} mono link={transactionUrl} />
        <ReceiptRow label="Settlement route" value={context.settlementRoute} />
        <ReceiptRow label="Gateway" value={context.gatewayStep} />
        <ReceiptRow label="Timestamp" value={new Date(timestamp * 1000).toLocaleString()} />
      </dl>

      <div className="grid gap-5 border-t border-[#171714]/10 px-5 py-5 sm:grid-cols-[1fr_auto] sm:items-end sm:px-6">
        <div>
          <p className="text-xs font-semibold text-[#31593e]">USDC steps used</p>
          <ul className="mt-2 space-y-1.5 text-sm text-[#4f5a4f]">
            {context.usdcSteps.map((step) => (
              <li className="flex gap-2" key={step}>
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#4e8f65]" aria-hidden="true" />
                {step}
              </li>
            ))}
          </ul>
          {context.approvalHash && (
            <a
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#31593e] underline"
              href={explorerLink(chainId, context.approvalHash, "tx")}
              rel="noreferrer"
              target="_blank"
            >
              View approval transaction
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
        <a className="route-button-primary" href={contractPage}>
          Open generated contract page
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}

function ReceiptRow({ label, link, mono = false, value }: { label: string; link?: string; mono?: boolean; value: string }) {
  const content = (
    <span className={`${mono ? "font-mono text-xs" : "text-sm"} break-all text-right text-[#171714]`}>
      {mono ? shortAddress(value) : value}
    </span>
  );

  return (
    <div className="grid gap-2 py-4 sm:grid-cols-[10rem_1fr] sm:items-center">
      <dt className="text-xs text-[#667065]">{label}</dt>
      <dd className="sm:justify-self-end">
        {link ? (
          <a className="inline-flex items-center gap-1.5 underline" href={link} rel="noreferrer" target="_blank">
            {content}
            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </a>
        ) : (
          content
        )}
      </dd>
    </div>
  );
}
