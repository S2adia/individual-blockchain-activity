
"use client";

import { useState } from "react";

import {
  createPublicClient,
  createWalletClient,
  custom,
  http,
  defineChain,
  isAddress,
  keccak256,
  stringToHex,
} from "viem";

import abi from "../../abi.json";

// MetaMask injects an EIP-1193 provider into the browser window.
declare global {
  interface Window {
    ethereum?: Parameters<typeof custom>[0];
  }
}

const didlab = defineChain({
  id: 252501,
  name: "DIDLab",
  nativeCurrency: {
    name: "TRUST",
    symbol: "TRUST",
    decimals: 18,
  },
  rpcUrls: {
    default: {
      http: ["https://eth.didlab.org"],
    },
  },
});

const CONTRACT_ADDRESS =
  "0x74483FA46Fc8ee453E0fE03485254dB6D24B1080";

const publicClient = createPublicClient({
  chain: didlab,
  transport: http(),
});

// Detect MetaMask rejection, including nested viem errors.
function isUserRejection(error: unknown): boolean {
  let current = error;

  while (current && typeof current === "object") {
    const err = current as {
      code?: number;
      name?: string;
      message?: string;
      cause?: unknown;
    };

    if (
      err.code === 4001 ||
      err.name === "UserRejectedRequestError" ||
      /user rejected|user denied/i.test(err.message || "")
    ) {
      return true;
    }

    if (err.cause === current) break;

    current = err.cause;
  }

  return false;
}

export default function VerifyProviderForm() {
  const [provider, setProvider] = useState("");
  const [status, setStatus] = useState("Idle");
  const [loading, setLoading] = useState(false);

  const [action, setAction] = useState<
    "simulate" | "submit" | "revert" | null
  >(null);

  // C1: Simulate without submitting a transaction.
  async function simulateVerification() {
    if (!isAddress(provider)) {
      setStatus("Please enter a valid provider wallet address.");
      return;
    }

    if (!window.ethereum) {
      setStatus("MetaMask is not installed.");
      return;
    }

    setLoading(true);
    setAction("simulate");
    setStatus("Checking transaction...");

    try {
      const walletClient = createWalletClient({
        chain: didlab,
        transport: custom(window.ethereum),
      });

      const [account] = await walletClient.requestAddresses();

      if (!account) {
        setStatus("No wallet account selected.");
        return;
      }

      const chainId = await walletClient.getChainId();

      if (chainId !== 252501) {
        setStatus("Wrong network. Please switch to DIDLab.");
        return;
      }

      // Verification expires in 30 days.
      const expiresAt = BigInt(
        Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60
      );

      // Demonstration-only credential commitment.
      // Never publish real personal identity information.
      const credentialHash = keccak256(
        stringToHex("serviceportal-demo-credential")
      );

      const { request } = await publicClient.simulateContract({
        address: CONTRACT_ADDRESS,
        abi,
        functionName: "verifyProvider",
        args: [provider, expiresAt, credentialHash],
        account,
      });

      console.log("Simulation successful:", request);

      setStatus(
        "Simulation successful! Transaction would succeed. Nothing has been sent. No gas consumed."
      );
    } catch (error) {
      console.error("Simulation error:", error);

      if (isUserRejection(error)) {
        setStatus(
          "Wallet request rejected by user. Nothing was sent."
        );
      } else {
        setStatus(
          error instanceof Error
            ? `Simulation failed: ${error.message}`
            : "Simulation failed."
        );
      }
    } finally {
      setLoading(false);
      setAction(null);
    }
  }

  // C2: Successful transaction.
  // C3: On-chain reverted transaction.
  // C4: User-rejected transaction.
  async function submitVerification(skipSimulation = false) {
    if (!isAddress(provider)) {
      setStatus("❌ Please enter a valid provider wallet address.");
      return;
    }

    if (!window.ethereum) {
      setStatus("❌ MetaMask is not installed.");
      return;
    }

    setLoading(true);
    setAction(skipSimulation ? "revert" : "submit");
    setStatus("⏳ Preparing verification transaction...");

    try {
      const walletClient = createWalletClient({
        chain: didlab,
        transport: custom(window.ethereum),
      });

      const [account] = await walletClient.requestAddresses();

      if (!account) {
        setStatus("❌ No wallet account selected.");
        return;
      }

      const chainId = await walletClient.getChainId();

      if (chainId !== 252501) {
        setStatus("❌ Wrong network. Please switch to DIDLab.");
        return;
      }

      const expiresAt = BigInt(
        Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60
      );

      const credentialHash = keccak256(
        stringToHex("serviceportal-demo-credential")
      );

      let hash: `0x${string}`;

      if (skipSimulation) {
        // C3: Test-only path.
        // Confirm that simulation fails before sending.
        let simulationFailed = false;

        try {
          await publicClient.simulateContract({
            address: CONTRACT_ADDRESS,
            abi,
            functionName: "verifyProvider",
            args: [provider, expiresAt, credentialHash],
            account,
          });
        } catch (error) {
          // Only proceed for the expected authorization failure.
          if (
            error instanceof Error &&
            error.message.includes(
              "AccessControlUnauthorizedAccount"
            )
          ) {
            simulationFailed = true;
          } else {
            throw error;
          }
        }

        if (!simulationFailed) {
          setStatus(
            "⚠️ Revert test stopped: this wallet is authorized. Switch to an unauthorized test wallet."
          );
          return;
        }

        setStatus(
          "⚠️ Test mode: Expected authorization failure detected. Confirm in MetaMask to demonstrate an on-chain revert."
        );

        // Explicit gas limit allows the transaction to be
        // submitted without normal gas estimation.
        hash = await walletClient.writeContract({
          address: CONTRACT_ADDRESS,
          abi,
          functionName: "verifyProvider",
          args: [provider, expiresAt, credentialHash],
          account,
          gas: BigInt(120000),
        });
      } else {
        // Normal transaction path.
        setStatus("⏳ Simulating transaction...");

        const { request } = await publicClient.simulateContract({
          address: CONTRACT_ADDRESS,
          abi,
          functionName: "verifyProvider",
          args: [provider, expiresAt, credentialHash],
          account,
        });

        setStatus("🦊 Waiting for MetaMask approval...");

        hash = await walletClient.writeContract(request);
      }

      // Transaction submitted to the blockchain.
      const sentAt = performance.now();

      setStatus(
        `📤 Transaction submitted!\nTransaction hash: ${hash}\nWaiting for blockchain confirmation...`
      );

      // Wait for the transaction receipt.
      const receipt = await publicClient.waitForTransactionReceipt({
        hash,
      });

      const confirmMs = Math.round(
        performance.now() - sentAt
      );

      const details =
        `Transaction hash: ${hash}\n` +
        `Block number: ${receipt.blockNumber}\n` +
        `Gas used: ${receipt.gasUsed}\n` +
        `Confirmation time: ${confirmMs} ms`;

      if (receipt.status === "success") {
        // C2: Successful on-chain transaction.
        setStatus(
          `✅ Verification confirmed!\n${details}`
        );
      } else {
        // C3: Reverted on-chain transaction.
        setStatus(
          `❌ Transaction reverted on chain.\n${details}\nGas was consumed. Provider verification state remains unchanged.`
        );
      }
    } catch (error: unknown) {
      console.error("Verification transaction error:", error);

      if (isUserRejection(error)) {
        // C4: User rejected the transaction in MetaMask.
        setStatus(
          "🚫 Transaction rejected by user in MetaMask.\nNothing was sent.\nNo transaction hash.\nNo gas consumed."
        );
      } else {
        const err = error as {
          shortMessage?: string;
          message?: string;
        };

        setStatus(
          `❌ Transaction failed: ${
            err.shortMessage ||
            err.message ||
            "Unknown error"
          }`
        );
      }
    } finally {
      setLoading(false);
      setAction(null);
    }
  }

  return (
    <div className="rounded-xl border border-purple-300 bg-white p-6 shadow-md text-gray-900">

      <h2 className="mb-4 text-xl font-bold">
        Verify a Service Provider
      </h2>

      <p className="mb-4">
        Authorized verifiers can simulate a provider verification
        transaction before submitting it to the blockchain.
      </p>

      <input
        type="text"
        value={provider}
        onChange={(e) => setProvider(e.target.value)}
        placeholder="Provider wallet address (0x...)"
        disabled={loading}
        className="w-full rounded-lg border border-gray-300 p-3"
      />

      <div className="mt-4 flex flex-wrap gap-3">

        {/* C1: Simulation */}
        <button
          onClick={simulateVerification}
          disabled={loading}
          className="rounded-lg bg-purple-600 px-5 py-3 text-white hover:bg-purple-700 disabled:opacity-50"
        >
          {action === "simulate"
            ? "Simulating..."
            : "Simulate Verification"}
        </button>

        {/* C2 and C4: Normal submission */}
        <button
          onClick={() => submitVerification(false)}
          disabled={loading}
          className="rounded-lg bg-green-600 px-5 py-3 text-white hover:bg-green-700 disabled:opacity-50"
        >
          {action === "submit"
            ? "Submitting..."
            : "Submit Verification"}
        </button>

        {/* C3: Intentional on-chain revert */}
        <button
          onClick={() => submitVerification(true)}
          disabled={loading}
          className="rounded-lg bg-red-600 px-5 py-3 text-white hover:bg-red-700 disabled:opacity-50"
        >
          {action === "revert"
            ? "Testing Revert..."
            : "Force Revert (Test Only)"}
        </button>

      </div>

      <p className="mt-3 text-sm text-gray-500">
        The Force Revert button is for DIDLab testing only.
        Use an unauthorized wallet to demonstrate a failed
        on-chain transaction. Gas may be consumed.
      </p>

      <p className="mt-4 break-words whitespace-pre-wrap">
        <strong>Status:</strong> {status}
      </p>

    </div>
  );
}
