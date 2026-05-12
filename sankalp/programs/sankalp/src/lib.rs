use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, MintTo, Token, TokenAccount};

declare_id!("B71ZT5zA7AnRzg2aX6jUeR9vja1g21XBiZAeJDztQMQW");

#[program]
pub mod sankalp {
    use super::*;

    pub fn initialize(ctx: Context<Initialize>) -> Result<()> {
        let faucet_state = &mut ctx.accounts.faucet_state;
        faucet_state.mint = ctx.accounts.mint.key();
        faucet_state.trusted_signer = ctx.accounts.trusted_signer.key();
        faucet_state.bump = ctx.bumps.faucet_state;
        faucet_state.mint_bump = ctx.bumps.mint;
        
        msg!("Faucet initialized with mint: {}", faucet_state.mint);
        Ok(())
    }

    pub fn claim(ctx: Context<Claim>, nullifier_hash: [u8; 32]) -> Result<()> {
        let nullifier_pda = &mut ctx.accounts.nullifier_pda;
        nullifier_pda.used = true;
        
        let amount = 10 * 1_000_000_000; // 10 tokens with 9 decimals

        let seeds = &[
            b"faucet_state".as_ref(),
            &[ctx.accounts.faucet_state.bump],
        ];
        let signer = &[&seeds[..]];

        token::mint_to(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                MintTo {
                    mint: ctx.accounts.mint.to_account_info(),
                    to: ctx.accounts.user_token_account.to_account_info(),
                    authority: ctx.accounts.faucet_state.to_account_info(),
                },
                signer,
            ),
            amount,
        )?;

        msg!("Claimed {} tokens for nullifier", amount);
        Ok(())
    }
}

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,

    #[account(
        init,
        payer = admin,
        space = 8 + 32 + 32 + 1 + 1,
        seeds = [b"faucet_state"],
        bump
    )]
    pub faucet_state: Account<'info, FaucetState>,

    #[account(
        init,
        payer = admin,
        mint::decimals = 9,
        mint::authority = faucet_state,
        seeds = [b"mint"],
        bump
    )]
    pub mint: Account<'info, Mint>,

    /// CHECK: This is just the public key we will require as a signer in claim
    pub trusted_signer: AccountInfo<'info>,

    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, Token>,
    pub rent: Sysvar<'info, Rent>,
}

#[derive(Accounts)]
#[instruction(nullifier_hash: [u8; 32])]
pub struct Claim<'info> {
    #[account(mut)]
    pub user: Signer<'info>,

    pub trusted_signer: Signer<'info>,

    #[account(
        mut,
        seeds = [b"faucet_state"],
        bump = faucet_state.bump,
        has_one = trusted_signer,
        has_one = mint
    )]
    pub faucet_state: Account<'info, FaucetState>,

    #[account(
        init,
        payer = user,
        space = 8 + 1,
        seeds = [b"nullifier", nullifier_hash.as_ref()],
        bump
    )]
    pub nullifier_pda: Account<'info, NullifierPDA>,

    #[account(
        mut,
        seeds = [b"mint"],
        bump = faucet_state.mint_bump
    )]
    pub mint: Account<'info, Mint>,

    #[account(
        mut,
        constraint = user_token_account.mint == mint.key(),
        constraint = user_token_account.owner == user.key()
    )]
    pub user_token_account: Account<'info, TokenAccount>,

    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, Token>,
}

#[account]
pub struct FaucetState {
    pub mint: Pubkey,
    pub trusted_signer: Pubkey,
    pub bump: u8,
    pub mint_bump: u8,
}

#[account]
pub struct NullifierPDA {
    pub used: bool,
}
