import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { Sankalp } from "../target/types/sankalp";
import { PublicKey, Keypair, SystemProgram } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID, createAssociatedTokenAccountInstruction, getAssociatedTokenAddress } from "@solana/spl-token";
import { assert } from "chai";
import * as crypto from "crypto";

describe("sankalp faucet", () => {
  anchor.setProvider(anchor.AnchorProvider.env());

  const program = anchor.workspace.Sankalp as Program<Sankalp>;
  const provider = anchor.getProvider() as anchor.AnchorProvider;
  const admin = provider.wallet;

  const trustedSigner = Keypair.generate();
  const user = Keypair.generate();

  let faucetStatePda: PublicKey;
  let mintPda: PublicKey;
  let faucetStateBump: number;
  let mintBump: number;

  before(async () => {
    // Airdrop some SOL to user and trusted signer for fees
    const airdropTx1 = await provider.connection.requestAirdrop(user.publicKey, 10 * anchor.web3.LAMPORTS_PER_SOL);
    const airdropTx2 = await provider.connection.requestAirdrop(trustedSigner.publicKey, 10 * anchor.web3.LAMPORTS_PER_SOL);
    await provider.connection.confirmTransaction(airdropTx1);
    await provider.connection.confirmTransaction(airdropTx2);

    [faucetStatePda, faucetStateBump] = PublicKey.findProgramAddressSync(
      [Buffer.from("faucet_state")],
      program.programId
    );

    [mintPda, mintBump] = PublicKey.findProgramAddressSync(
      [Buffer.from("mint")],
      program.programId
    );
  });

  it("Is initialized!", async () => {
    const tx = await program.methods
      .initialize()
      .accounts({
        admin: admin.publicKey,
        faucetState: faucetStatePda,
        mint: mintPda,
        trustedSigner: trustedSigner.publicKey,
        systemProgram: SystemProgram.programId,
        tokenProgram: TOKEN_PROGRAM_ID,
        rent: anchor.web3.SYSVAR_RENT_PUBKEY,
      })
      .rpc();

    console.log("Initialized transaction signature", tx);

    const state = await program.account.faucetState.fetch(faucetStatePda);
    assert.ok(state.mint.equals(mintPda));
    assert.ok(state.trustedSigner.equals(trustedSigner.publicKey));
  });

  it("Claims tokens successfully", async () => {
    const nullifierString = "123456789012345678901234567890";
    const nullifierHash = crypto.createHash('sha256').update(nullifierString).digest();
    const nullifierArray = Array.from(nullifierHash);

    const [nullifierPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("nullifier"), nullifierHash],
      program.programId
    );

    const userTokenAccount = await getAssociatedTokenAddress(mintPda, user.publicKey);

    // Create ATA manually
    const createAtaTx = new anchor.web3.Transaction().add(
      createAssociatedTokenAccountInstruction(
        user.publicKey,
        userTokenAccount,
        user.publicKey,
        mintPda
      )
    );
    await provider.connection.sendTransaction(createAtaTx, [user]);

    // To sign the claim transaction, we need both user and trusted_signer to sign it!
    const tx = await program.methods
      .claim(nullifierArray)
      .accounts({
        user: user.publicKey,
        trustedSigner: trustedSigner.publicKey,
        faucetState: faucetStatePda,
        nullifierPda: nullifierPda,
        mint: mintPda,
        userTokenAccount: userTokenAccount,
        systemProgram: SystemProgram.programId,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .signers([user, trustedSigner])
      .rpc();

    console.log("Claimed transaction signature", tx);

    const npda = await program.account.nullifierPda.fetch(nullifierPda);
    assert.ok(npda.used === true);
    
    // Validate balance
    const balance = await provider.connection.getTokenAccountBalance(userTokenAccount);
    assert.equal(balance.value.uiAmount, 10);
  });

  it("Fails on duplicate claim", async () => {
    const nullifierString = "123456789012345678901234567890";
    const nullifierHash = crypto.createHash('sha256').update(nullifierString).digest();
    const nullifierArray = Array.from(nullifierHash);

    const [nullifierPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("nullifier"), nullifierHash],
      program.programId
    );

    const userTokenAccount = await getAssociatedTokenAddress(mintPda, user.publicKey);

    try {
      await program.methods
        .claim(nullifierArray)
        .accounts({
          user: user.publicKey,
          trustedSigner: trustedSigner.publicKey,
          faucetState: faucetStatePda,
          nullifierPda: nullifierPda,
          mint: mintPda,
          userTokenAccount: userTokenAccount,
          systemProgram: SystemProgram.programId,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .signers([user, trustedSigner])
        .rpc();
      assert.fail("Should have failed duplicate claim");
    } catch (e: any) {
      assert.include(e.message, "custom program error");
    }
  });
});
