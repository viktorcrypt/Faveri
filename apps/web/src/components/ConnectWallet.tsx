"use client";

import { Cable, CheckCircle2, LogOut, Network } from "lucide-react";
import { useAccount, useChainId, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { primaryInkChain, supportedChains } from "@/lib/chains";
import { shortAddress } from "@/lib/format";

type ConnectWalletProps = {
  connectedOnly?: boolean;
  label?: string;
  variant?: "chrome" | "action" | "preflight";
};

export function ConnectWallet({ connectedOnly = false, label = "Connect", variant = "chrome" }: ConnectWalletProps = {}) {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending: isSwitching } = useSwitchChain();

  const chain = supportedChains.find((item) => item.id === chainId);
  const injectedConnector =
    connectors.find((connector) => connector.name === "Injected") ??
    connectors.find((connector) => connector.name.toLowerCase().includes("metamask"));
  const walletConnectConnector = connectors.find((connector) => connector.name.toLowerCase().includes("walletconnect"));
  const hasInjectedProvider = typeof window !== "undefined" && "ethereum" in window;
  const preferredConnector = hasInjectedProvider
    ? injectedConnector ?? walletConnectConnector ?? connectors[0]
    : walletConnectConnector ?? injectedConnector ?? connectors[0];

  if (!isConnected) {
    if (connectedOnly) {
      return null;
    }

    const buttonClass =
      variant === "preflight"
        ? "route-button-primary bg-[#d8f0d4] px-5 text-[#162018] hover:bg-[#e4f6e1]"
        : variant === "action"
          ? "route-button-primary px-5 py-3"
          : "chrome-pill inline-flex items-center justify-center gap-2 rounded-full px-3 py-2 text-sm font-semibold text-[#171714] transition-transform hover:scale-[1.03] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50";

    return (
      <div className="flex flex-wrap gap-2">
        {preferredConnector ? (
          <button
            className={buttonClass}
            disabled={isPending}
            onClick={() => connect({ connector: preferredConnector })}
            type="button"
          >
            <Cable className="h-4 w-4" aria-hidden="true" />
            {isPending ? "Opening wallet" : label}
          </button>
        ) : (
          <button
            className="chrome-pill inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-full px-3 py-2 text-sm font-semibold text-[#171714]/50"
            disabled
            type="button"
          >
            <Cable className="h-4 w-4" aria-hidden="true" />
            No wallet
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="liquid-glass inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs text-[#171714]">
        <CheckCircle2 className="h-4 w-4 text-[#4e8f65]" aria-hidden="true" />
        {shortAddress(address)}
      </span>
      <span className="liquid-glass hidden items-center gap-2 rounded-full px-3 py-2 text-xs text-[#55584f] sm:inline-flex">
        <Network className="h-4 w-4 text-[#4e8f65]" aria-hidden="true" />
        {chain?.name ?? `Chain ${chainId}`}
      </span>
      {!chain && (
        <button
          className="button-secondary rounded-full"
          disabled={isSwitching}
          onClick={() => switchChain({ chainId: primaryInkChain.id })}
          type="button"
        >
          Switch to Ink
        </button>
      )}
      <button className="liquid-glass inline-flex items-center justify-center rounded-full px-3 py-2 text-[#171714] transition-transform hover:scale-105 active:scale-95" onClick={() => disconnect()} type="button">
        <LogOut className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

