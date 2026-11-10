
"use client";

import { useCallback, useEffect, useState } from "react";
import { ethers } from "ethers";

// MetaMask provider type with event support
type MetaMaskProvider = ethers.Eip1193Provider & {
  on: (
    event: string,
    listener: (...args: unknown[]) => void
  ) => void;
  removeListener: (
    event: string,
    listener: (...args: unknown[]) => void
  ) => void;
};

type EthereumWindow = Window & {
  ethereum?: MetaMaskProvider;
};

const CONTRACT_ADDRESS =
  "0x8500C0C4156f29a57b529C358e9c96007911952D";

const INITIAL_RECORD_ID =
  "0xf531dd1af032b9d22c1704a561b3839c89be1bb0c25f6167923ddfca349052a4";

const RPC_URL = "https://eth.didlab.org";
const CHAIN_ID = BigInt(252501);

const ABI = [
  "function get(bytes32) view returns (tuple(bytes32 digest, string cid, address submitter, uint64 submittedAt, address verifier, uint64 verifiedAt))",
  "function DEFAULT_ADMIN_ROLE() view returns (bytes32)",
  "function SUBMITTER_ROLE() view returns (bytes32)",
  "function VERIFIER_ROLE() view returns (bytes32)",
  "function hasRole(bytes32,address) view returns (bool)",
  "function anchor(bytes32 recordId, bytes32 digest, string cid)",
  "function verify(bytes32 recordId)",
];

type CredentialRecord = {
  digest: string;
  cid: string;
  submitter: string;
  submittedAt: string;
  verifier: string;
  verifiedAt: string;
  verified: boolean;
};

type WalletRoles = {
  admin: boolean;
  submitter: boolean;
  verifier: boolean;
};

const emptyRoles: WalletRoles = {
  admin: false,
  submitter: false,
  verifier: false,
};

export default function AnchorRegistryPanel() {
  const [recordId, setRecordId] = useState(INITIAL_RECORD_ID);
  const [record, setRecord] = useState<CredentialRecord | null>(null);
  const [loadedRecordId, setLoadedRecordId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [wallet, setWallet] = useState("");
  const [walletError, setWalletError] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [roles, setRoles] = useState<WalletRoles>(emptyRoles);

  const [txBusy, setTxBusy] = useState(false);
  const [txMessage, setTxMessage] = useState("");

  const [newRecordId, setNewRecordId] = useState("");
  const [newDigest, setNewDigest] = useState("");
  const [newCid, setNewCid] = useState("");

  const [integrityChecked, setIntegrityChecked] = useState(false);

  // Read an anchored record from DIDLab
  const loadRecord = useCallback(async (id: string) => {
    setLoading(true);
    setError("");
    setRecord(null);
    setLoadedRecordId("");
    setIntegrityChecked(false);

    try {
      if (!ethers.isHexString(id, 32)) {
        throw new Error(
          "Record ID must be 0x followed by 64 hex characters"
        );
      }

      const provider = new ethers.JsonRpcProvider(RPC_URL);

      const network = await provider.getNetwork();

      if (network.chainId !== CHAIN_ID) {
        throw new Error("Unexpected blockchain network");
      }

      const registry = new ethers.Contract(
        CONTRACT_ADDRESS,
        ABI,
        provider
      );

      const result = await registry.get(id);

      const verified =
        result.verifier !== ethers.ZeroAddress;

      setRecord({
        digest: result.digest,
        cid: result.cid,
        submitter: result.submitter,
        submittedAt: new Date(
          Number(result.submittedAt) * 1000
        ).toLocaleString(),
        verifier: result.verifier,
        verifiedAt: verified
          ? new Date(
              Number(result.verifiedAt) * 1000
            ).toLocaleString()
          : "Not verified",
        verified,
      });

      setLoadedRecordId(id);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load record"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // Load the original credential when the page opens
  useEffect(() => {
    void loadRecord(INITIAL_RECORD_ID);
  }, [loadRecord]);

  // Clear wallet information when accounts change
  const resetWallet = useCallback(() => {
    setWallet("");
    setRoles(emptyRoles);
    setWalletError("");
    setIntegrityChecked(false);
  }, []);

  // Listen for MetaMask account/network changes
  useEffect(() => {
    const ethereum = (window as EthereumWindow).ethereum;

    if (!ethereum) return;

    const changed = () => {
      resetWallet();
    };

    ethereum.on("accountsChanged", changed);
    ethereum.on("chainChanged", changed);

    return () => {
      ethereum.removeListener("accountsChanged", changed);
      ethereum.removeListener("chainChanged", changed);
    };
  }, [resetWallet]);

  // Connect MetaMask and read wallet roles
  async function connectWallet() {
    setConnecting(true);
    setWalletError("");

    try {
      const ethereum = (window as EthereumWindow).ethereum;

      if (!ethereum) {
        throw new Error("MetaMask not detected");
      }

      const provider = new ethers.BrowserProvider(ethereum);

      await provider.send("eth_requestAccounts", []);

      const network = await provider.getNetwork();

      if (network.chainId !== CHAIN_ID) {
        throw new Error(
          "Switch MetaMask to DIDLab (252501)"
        );
      }

      const signer = await provider.getSigner();
      const address = await signer.getAddress();

      const registry = new ethers.Contract(
        CONTRACT_ADDRESS,
        ABI,
        provider
      );

      const [adminRole, submitterRole, verifierRole] =
        await Promise.all([
          registry.DEFAULT_ADMIN_ROLE(),
          registry.SUBMITTER_ROLE(),
          registry.VERIFIER_ROLE(),
        ]);

      const [admin, submitter, verifier] =
        await Promise.all([
          registry.hasRole(adminRole, address),
          registry.hasRole(submitterRole, address),
          registry.hasRole(verifierRole, address),
        ]);

      setWallet(address);
      setRoles({ admin, submitter, verifier });
      setIntegrityChecked(false);
    } catch (err) {
      resetWallet();

      setWalletError(
        err instanceof Error
          ? err.message
          : "Wallet connection failed"
      );
    } finally {
      setConnecting(false);
    }
  }

  // Get the contract connected to the current signer
  async function getSignedContract() {
    const ethereum = (window as EthereumWindow).ethereum;

    if (!ethereum) {
      throw new Error("MetaMask not detected");
    }

    const provider = new ethers.BrowserProvider(ethereum);

    const network = await provider.getNetwork();

    if (network.chainId !== CHAIN_ID) {
      throw new Error("Switch MetaMask to DIDLab");
    }

    const signer = await provider.getSigner();
    const address = await signer.getAddress();

    if (
      !wallet ||
      wallet.toLowerCase() !== address.toLowerCase()
    ) {
      throw new Error(
        "Wallet changed. Reconnect to refresh roles."
      );
    }

    return {
      registry: new ethers.Contract(
        CONTRACT_ADDRESS,
        ABI,
        signer
      ),
      address,
    };
  }

  // Anchor a new encrypted credential
  async function anchorCredential() {
    setTxBusy(true);
    setTxMessage("");

    try {
      const { registry, address } =
        await getSignedContract();

      const role = await registry.SUBMITTER_ROLE();

      if (!(await registry.hasRole(role, address))) {
        throw new Error("Wallet lacks SUBMITTER_ROLE");
      }

      if (
        !ethers.isHexString(newRecordId, 32) ||
        newRecordId === ethers.ZeroHash
      ) {
        throw new Error(
          "Enter a nonzero 32-byte record ID"
        );
      }

      if (
        !ethers.isHexString(newDigest, 32) ||
        newDigest === ethers.ZeroHash
      ) {
        throw new Error(
          "Enter a nonzero 32-byte SHA-256 digest"
        );
      }

      if (!newCid.trim()) {
        throw new Error("Encrypted IPFS CID is required");
      }

      const tx = await registry.anchor(
        newRecordId,
        newDigest,
        newCid.trim()
      );

      setTxMessage(`Transaction submitted: ${tx.hash}`);

      await tx.wait();

      setTxMessage(
        `Credential anchored successfully. Transaction: ${tx.hash}`
      );

      setRecordId(newRecordId);
      await loadRecord(newRecordId);
    } catch (err) {
      setTxMessage(
        err instanceof Error
          ? err.message
          : "Anchoring failed"
      );
    } finally {
      setTxBusy(false);
    }
  }

  // Independently check encrypted IPFS file integrity
  async function checkIntegrity() {
    setTxBusy(true);
    setTxMessage("");
    setIntegrityChecked(false);

    try {
      if (!record || !loadedRecordId) {
        throw new Error("Load a record first");
      }

      const response = await fetch(
        `https://gateway.didlab.org/ipfs/${encodeURIComponent(record.cid)}`,
        { cache: "no-store" }
      );

      if (!response.ok) {
        throw new Error(
          `IPFS download failed: HTTP ${response.status}`
        );
      }

      const bytes = await response.arrayBuffer();

      const hash = await crypto.subtle.digest(
        "SHA-256",
        bytes
      );

      const actual =
        "0x" +
        Array.from(
          new Uint8Array(hash),
          (b) => b.toString(16).padStart(2, "0")
        ).join("");

      if (
        actual.toLowerCase() !==
        record.digest.toLowerCase()
      ) {
        throw new Error(
          "Integrity check FAILED: ciphertext digest differs from on-chain digest"
        );
      }

      setIntegrityChecked(true);

      setTxMessage(
        "Integrity check PASSED: IPFS ciphertext SHA-256 matches the on-chain digest."
      );
    } catch (err) {
      setTxMessage(
        err instanceof Error
          ? err.message
          : "Integrity check failed"
      );
    } finally {
      setTxBusy(false);
    }
  }

  // Verify an anchored credential
  async function verifyCredential() {
    setTxBusy(true);
    setTxMessage("");

    try {
      if (!integrityChecked) {
        throw new Error(
          "Check IPFS ciphertext integrity first"
        );
      }

      if (!record || !loadedRecordId || record.verified) {
        throw new Error(
          "Record is already verified or not loaded"
        );
      }

      const { registry, address } =
        await getSignedContract();

      const role = await registry.VERIFIER_ROLE();

      if (!(await registry.hasRole(role, address))) {
        throw new Error("Wallet lacks VERIFIER_ROLE");
      }

      const latest = await registry.get(loadedRecordId);

      if (latest.verifier !== ethers.ZeroAddress) {
        throw new Error("Already verified");
      }

      if (
        latest.submitter.toLowerCase() ===
        address.toLowerCase()
      ) {
        throw new Error(
          "Self-verification not allowed"
        );
      }

      if (
        latest.digest.toLowerCase() !==
          record.digest.toLowerCase() ||
        latest.cid !== record.cid
      ) {
        throw new Error(
          "Record changed. Reload and recheck integrity."
        );
      }

      const tx = await registry.verify(loadedRecordId);

      setTxMessage(`Transaction submitted: ${tx.hash}`);

      await tx.wait();

      setTxMessage(
        `Credential verified successfully. Transaction: ${tx.hash}`
      );

      await loadRecord(loadedRecordId);
    } catch (err) {
      setTxMessage(
        err instanceof Error
          ? err.message
          : "Verification failed"
      );
    } finally {
      setTxBusy(false);
    }
  }

  return (
    <section className="bg-indigo-50 px-6 py-16">
      <div className="mx-auto max-w-5xl">
        <h2 className="mb-4 text-3xl font-bold text-slate-900">
          Credential Anchoring &amp; Verification
        </h2>

        <p className="mb-6 text-slate-600">
          Guided Lab 2 — Live blockchain credential
          records from the DIDLab test network.
        </p>

        <div className="rounded-xl border border-indigo-200 bg-white p-6">
          <h3 className="mb-4 text-xl font-semibold text-indigo-700">
            AnchorRegistry — DIDLab
          </h3>

          <p className="mb-4 break-all text-sm text-slate-600">
            Contract: {CONTRACT_ADDRESS}
          </p>

          {/* Wallet Authorization */}
          <div className="mb-6 rounded-lg border border-slate-200 bg-slate-50 p-5">
            <h4 className="mb-3 font-semibold text-slate-900">
              Wallet Authorization
            </h4>

            <button
              type="button"
              onClick={connectWallet}
              disabled={connecting}
              className="rounded-lg bg-indigo-700 px-5 py-2 font-semibold text-white disabled:opacity-50"
            >
              {connecting
                ? "Connecting..."
                : wallet
                  ? "Refresh Wallet Roles"
                  : "Connect MetaMask"}
            </button>

            {walletError && (
              <p className="mt-3 break-all text-sm text-red-600">
                {walletError}
              </p>
            )}

            {wallet && (
              <div className="mt-4 space-y-2 text-sm text-slate-700">
                <p className="break-all">
                  <strong>Connected Wallet:</strong> {wallet}
                </p>

                <p>
                  <strong>Admin:</strong>{" "}
                  {roles.admin ? "Yes" : "No"}
                </p>

                <p>
                  <strong>Submitter:</strong>{" "}
                  {roles.submitter ? "Yes" : "No"}
                </p>

                <p>
                  <strong>Verifier:</strong>{" "}
                  {roles.verifier ? "Yes" : "No"}
                </p>
              </div>
            )}

            {/* Anchor form */}
            {wallet && roles.submitter && (
              <div className="mt-5 rounded-lg border bg-white p-4 text-slate-800">
                <h4 className="mb-3 font-semibold">
                  Anchor New Credential
                </h4>

                <p className="mb-3 text-sm">
                  Use a new record ID and the SHA-256 digest
                  of an encrypted file already uploaded to IPFS.
                </p>

                <input
                  aria-label="New record ID"
                  value={newRecordId}
                  onChange={(e) =>
                    setNewRecordId(e.target.value)
                  }
                  placeholder="Record ID (0x + 64 hex characters)"
                  className="mb-3 w-full rounded border p-2"
                />

                <input
                  aria-label="New SHA-256 digest"
                  value={newDigest}
                  onChange={(e) =>
                    setNewDigest(e.target.value)
                  }
                  placeholder="SHA-256 digest (0x + 64 hex characters)"
                  className="mb-3 w-full rounded border p-2"
                />

                <input
                  aria-label="Encrypted IPFS CID"
                  value={newCid}
                  onChange={(e) =>
                    setNewCid(e.target.value)
                  }
                  placeholder="Encrypted IPFS CID"
                  className="mb-3 w-full rounded border p-2"
                />

                <button
                  type="button"
                  onClick={anchorCredential}
                  disabled={txBusy}
                  className="rounded bg-indigo-700 px-4 py-2 text-white disabled:opacity-50"
                >
                  {txBusy
                    ? "Processing..."
                    : "Anchor Credential"}
                </button>
              </div>
            )}

            {/* Verification panel */}
            {wallet && roles.verifier && (
              <div className="mt-5 rounded-lg border bg-white p-4 text-slate-800">
                <h4 className="mb-3 font-semibold">
                  Verify Credential
                </h4>

                <p className="mb-3 text-sm">
                  Compare the encrypted IPFS file&apos;s
                  SHA-256 digest with the on-chain digest
                  before signing the verification transaction.
                </p>

                <button
                  type="button"
                  onClick={checkIntegrity}
                  disabled={txBusy || !record}
                  className="mr-3 mb-3 rounded bg-indigo-700 px-4 py-2 text-white disabled:opacity-50"
                >
                  Check IPFS Integrity
                </button>

                <button
                  type="button"
                  onClick={verifyCredential}
                  disabled={
                    txBusy ||
                    !record ||
                    record.verified ||
                    !integrityChecked
                  }
                  className="rounded bg-green-700 px-4 py-2 text-white disabled:opacity-50"
                >
                  {record?.verified
                    ? "Already Verified"
                    : "Verify Credential"}
                </button>
              </div>
            )}

            {txMessage && (
              <p
                role="status"
                className="mt-4 break-all text-sm text-slate-700"
              >
                {txMessage}
              </p>
            )}
          </div>

          {/* Record lookup */}
          <div className="mb-5 text-sm text-slate-700">
            <label
              htmlFor="lookup-record"
              className="mb-2 block font-semibold"
            >
              Look up a Record ID
            </label>

            <input
              id="lookup-record"
              value={recordId}
              onChange={(e) => {
                setRecordId(e.target.value);
                setRecord(null);
                setLoadedRecordId("");
                setIntegrityChecked(false);
              }}
              className="mb-2 w-full rounded border p-2"
            />

            <button
              type="button"
              onClick={() => void loadRecord(recordId)}
              disabled={loading || txBusy}
              className="rounded bg-indigo-700 px-4 py-2 text-white disabled:opacity-50"
            >
              Load Record
            </button>
          </div>

          {loading && (
            <p>Loading blockchain record...</p>
          )}

          {error && (
            <p className="break-all text-red-600">
              Error: {error}
            </p>
          )}

          {/* Display blockchain record */}
          {record && (
            <div className="space-y-3 text-sm text-slate-700">
              <p className="break-all">
                <strong>Record ID:</strong>{" "}
                {loadedRecordId}
              </p>

              <p className="break-all">
                <strong>SHA-256 Digest:</strong>{" "}
                {record.digest}
              </p>

              <p className="break-all">
                <strong>IPFS CID:</strong>{" "}
                {record.cid}
              </p>

              <p className="break-all">
                <strong>Submitter:</strong>{" "}
                {record.submitter}
              </p>

              <p>
                <strong>Submitted At:</strong>{" "}
                {record.submittedAt}
              </p>

              <p className="break-all">
                <strong>Verifier:</strong>{" "}
                {record.verifier}
              </p>

              <p>
                <strong>Verified At:</strong>{" "}
                {record.verifiedAt}
              </p>

              <p
                className={
                  record.verified
                    ? "font-semibold text-green-700"
                    : "font-semibold text-amber-700"
                }
              >
                Status:{" "}
                {record.verified
                  ? "Verified"
                  : "Pending Verification"}
              </p>

              <a
                href={`https://gateway.didlab.org/ipfs/${encodeURIComponent(record.cid)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block font-semibold text-indigo-700 underline"
              >
                View Encrypted File on IPFS
              </a>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
