import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { SolanaTipping } from "../target/types/solana_tipping";
import { assert } from "chai";

describe("solana_tipping", () => {
  // Configure the client to use the local cluster.
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.SolanaTipping as Program<SolanaTipping>;

  // Define the tipper (us) and a new, random wallet for the recipient.
  const tipper = provider.wallet;
  const recipient = anchor.web3.Keypair.generate();

  it("Can send a tip and transfer SOL!", async () => {
    // --- 1. Airdrop some SOL to the recipient for rent exemption ---
    // This is needed so their account can be created on-chain.
    const airdropTx = await provider.connection.requestAirdrop(
      recipient.publicKey,
      anchor.web3.LAMPORTS_PER_SOL // Airdrop 1 SOL
    );
    await provider.connection.confirmTransaction(airdropTx);
    
    // --- 2. Get the recipient's balance *before* the tip ---
    const balanceBefore = await provider.connection.getBalance(recipient.publicKey);
    console.log(`Recipient balance before tip: ${balanceBefore} lamports`);

    // --- 3. Define the tip details ---
    const tipAmount = new anchor.BN(500_000_000); // 0.5 SOL in lamports
    const reactionId = 1; // e.g., a "heart" reaction

    // --- 4. Call our `send_tip` instruction ---
    const tx = await program.methods
      .sendTip(tipAmount, reactionId)
      .accounts({
        tipper: tipper.publicKey,
        recipient: recipient.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();
    
    console.log("Tip transaction signature", tx);
    await provider.connection.confirmTransaction(tx);

    // --- 5. Get the recipient's balance *after* the tip ---
    const balanceAfter = await provider.connection.getBalance(recipient.publicKey);
    console.log(`Recipient balance after tip:  ${balanceAfter} lamports`);

    // --- 6. Assert that the balance increased correctly ---
    // This is the actual test! We check if the final balance is the initial balance plus the tip.
    assert.strictEqual(
      balanceAfter,
      balanceBefore + tipAmount.toNumber(),
      "Recipient's balance should have increased by the tip amount!"
    );
  });
});