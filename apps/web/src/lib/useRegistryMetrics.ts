"use client";

import { useEffect, useState } from "react";
import type { Address } from "viem";
import { createPublicClient, http } from "viem";
import { ink } from "viem/chains";
import { arcTestnet, inkMainnet } from "@/lib/chains";
import { inkLauncherRegistryAbi } from "@/generated/contracts";
import { getRegistryAddress } from "@/lib/registry";

export type LaunchRecord = {
  deployer: Address;
  deployedContract: Address;
  templateId: number;
  templateName: string;
  metadata: string;
  timestamp: bigint;
};

type MetricsState = {
  block?: bigint;
  updated?: number;
  total: bigint;
  usage: Record<number, bigint>;
  recent: LaunchRecord[];
  isLoading: boolean;
  error?: string;
  registryAddress?: Address;
};

function normalizeDeployment(raw: any): LaunchRecord {
  return {
    deployer: raw.deployer ?? raw[0],
    deployedContract: raw.deployedContract ?? raw[1],
    templateId: Number(raw.templateId ?? raw[2]),
    templateName: raw.templateName ?? raw[3],
    metadata: raw.metadata ?? raw[4],
    timestamp: BigInt(raw.timestamp ?? raw[5])
  };
}

function analyticsClient(chain: typeof inkMainnet | typeof arcTestnet) {
  return createPublicClient({
    chain: chain.id === ink.id ? ink : arcTestnet,
    transport: http(chain.rpcUrls.default.http[0]),
    batch: { multicall: { batchSize: 4096 } }
  });
}

export const clients = { ink: analyticsClient(inkMainnet), arc: analyticsClient(arcTestnet) };

export function useRegistryMetrics(network: keyof typeof clients, enabled: boolean) {
  const client = clients[network];
  const registryAddress = getRegistryAddress(client.chain.id);
  const [state, setState] = useState<MetricsState>({
    total: 0n,
    recent: [],
    usage: {},
    isLoading: true,
    registryAddress
  });

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    async function load() {
      if (!registryAddress) {
        setState((s) => ({ ...s, isLoading: false, error: "Registry missing" }));
        return;
      }
      const block = await client.getBlockNumber();
      const contract = { address: registryAddress, abi: inkLauncherRegistryAbi, blockNumber: block };
      const total = (await client.readContract({ ...contract, functionName: "getDeploymentsCount" })) as bigint;
      const recent: LaunchRecord[] = [];
      const usage: Record<number, bigint> = {};
      for (let start = 0; start < Number(total); start += 40) {
        if (cancelled) return;
        const page = await Promise.all(
          Array.from({ length: Math.min(40, Number(total) - start) }, (_, i) =>
            client.readContract({ ...contract, functionName: "getDeployment", args: [BigInt(start + i)] })
          )
        );
        for (const raw of page) {
          const record = normalizeDeployment(raw);
          usage[record.templateId] = (usage[record.templateId] ?? 0n) + 1n;
          recent.push(record);
        }
      }
      if (!cancelled)
        setState({
          total,
          usage,
          recent: recent.reverse(),
          block,
          registryAddress,
          updated: Date.now(),
          isLoading: false
        });
    }
    void load().catch(() => {
      if (!cancelled) setState((s) => ({ ...s, isLoading: false, error: "Registry RPC unavailable" }));
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, client, registryAddress]);
  return state;
}
