use anchor_lang::prelude::*;
use anchor_lang::system_program; // We need to import this to use the System Program for transfers

// This is your program's unique ID on the blockchain.
// Anchor will automatically update it when you deploy.
declare_id!("EjXBTwAHvgDvin5y4YtkxL2xxHemkCxxHUKacX312PrB");

#[program]
pub mod solana_tipping {
    use super::*;

    // This is the main instruction our front-end will call.
    // It takes in the amount of the tip and a reaction ID.
    pub fn send_tip(
        ctx: Context<SendTip>,
        amount: u64,
        reaction_id: u8,
    ) -> Result<()> {
        // --- THIS IS THE SECURE WAY TO TRANSFER SOL ---
        // 1. We create a context for the Cross-Program Invocation (CPI).
        //    This tells our program that we want to call another program (the System Program).
        let cpi_context = CpiContext::new(
            ctx.accounts.system_program.to_account_info(),
            system_program::Transfer {
                from: ctx.accounts.tipper.to_account_info(),
                to: ctx.accounts.recipient.to_account_info(),
            },
        );

        // 2. We execute the `transfer` instruction on the System Program,
        //    passing in our context and the amount.
        system_program::transfer(cpi_context, amount)?;
        
        // After the transfer is successful, we emit an event.
        // Our front-end can listen for this event to trigger animations.
        emit!(TipEvent {
            tipper: *ctx.accounts.tipper.key,
            recipient: *ctx.accounts.recipient.key,
            amount,
            reaction_id,
        });

        Ok(())
    }
}

// This struct defines all the accounts that the `send_tip` instruction needs.
#[derive(Accounts)]
pub struct SendTip<'info> {
    // The `tipper` must be a signer of the transaction and their account is mutable
    // because they are sending SOL.
    #[account(mut)]
    pub tipper: Signer<'info>,

    // The `recipient`'s account is also mutable because they are receiving SOL.
    /// CHECK: This is safe because we are only transferring SOL to this account.
    /// It can be any address (user wallet, PDA, etc.).
    #[account(mut)]
    pub recipient: UncheckedAccount<'info>,

    // We must include the System Program here because our instruction uses it to transfer SOL.
    pub system_program: Program<'info, System>,
}

// This defines the structure of the event we are emitting.
#[event]
pub struct TipEvent {
    pub tipper: Pubkey,
    pub recipient: Pubkey,
    pub amount: u64,
    pub reaction_id: u8,
}