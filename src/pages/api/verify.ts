import { NextApiRequest, NextApiResponse } from "next";
import { verifyAnonAadhaarProof, AnonAadhaarProof } from "@anon-aadhaar/core";
import { Keypair } from "@solana/web3.js";
import bs58 from "bs58";
import crypto from "crypto";
import nacl from "tweetnacl";

const TRUSTED_SIGNER_PRIVATE_KEY = process.env.TRUSTED_SIGNER_PRIVATE_KEY || "5Xw8hS21TqQoGzW2xZ6n8f6a9R1nB1r6S4zV9mQ5dYp3L2nJ5kM4v8R9d4aW1q8";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { proof, userPubkeyBase58, transaction } = req.body;

    if (!proof || !userPubkeyBase58) {
      return res.status(400).json({ error: "Missing proof or user public key" });
    }

    // Handle case where proof is passed as a string
    let parsedProof = proof;
    if (typeof proof === "string") {
      try {
        parsedProof = JSON.parse(proof);
      } catch (e) {
        return res.status(400).json({ error: "Invalid proof JSON format" });
      }
    }

    // 1. Verify the Anon Aadhaar Proof
    let isValid = false;
    try {
      isValid = await verifyAnonAadhaarProof(parsedProof);
    } catch (e) {
      console.error("verifyAnonAadhaarProof error:", e);
    }

    if (!isValid) {
      return res.status(401).json({ error: "Invalid Anon Aadhaar Proof" });
    }

    // 2. Extract Nullifier
    // Depending on the SDK version, the nullifier is either in parsedProof.nullifier or parsedProof.proof.nullifier
    const nullifierStr = parsedProof.nullifier || (parsedProof.proof && parsedProof.proof.nullifier);
    
    if (!nullifierStr) {
      return res.status(400).json({ error: "Could not extract nullifier from proof" });
    }

    // 3. Hash the nullifier to 32 bytes to match the Anchor program expectations
    const nullifierHash = crypto.createHash('sha256').update(nullifierStr).digest();
    const nullifierArray = Array.from(nullifierHash);

    if (transaction) {
      const txBuffer = Buffer.from(transaction, "base64");
      
      let trustedKeypair: Keypair;
      try {
        trustedKeypair = Keypair.fromSecretKey(bs58.decode(TRUSTED_SIGNER_PRIVATE_KEY));
      } catch (e) {
        trustedKeypair = Keypair.generate();
        console.log("Using generated trusted keypair", trustedKeypair.publicKey.toBase58());
      }
      
      const signature = nacl.sign.detached(txBuffer, trustedKeypair.secretKey);
      
      return res.status(200).json({ 
        signature: bs58.encode(signature), 
        nullifierArray,
        trustedSignerPubkey: trustedKeypair.publicKey.toBase58()
      });
    }

    return res.status(200).json({ 
      success: true, 
      nullifierArray 
    });

  } catch (err: any) {
    console.error("Error verifying proof:", err);
    return res.status(500).json({ error: "Internal server error", details: err.message });
  }
}
