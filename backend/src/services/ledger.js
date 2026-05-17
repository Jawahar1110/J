const crypto = require("crypto");

/**
 * Generates a SHA-256 hash for a water transaction to simulate a blockchain entry.
 * In a real blockchain, this would be submitted to a smart contract.
 * Here, we create a verifiable "chain" link.
 */
function signTransaction(data, previousHash = "0".repeat(64)) {
  const payload = JSON.stringify({
    farmId: data.farmId,
    timestamp: data.timestamp || new Date().toISOString(),
    liters: data.liters,
    actor: data.actor,
    previousHash
  });

  return crypto.createHash("sha256").update(payload).digest("hex");
}

module.exports = { signTransaction };
