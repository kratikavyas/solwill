use anchor_lang::prelude::*;
use anchor_lang::system_program;

declare_id!("5QyjXjweKPfaGmQw11ArWfg7vK59JJ9xcnQwJWiAhdPw");

#[program]
pub mod last_word {
    use super::*;

    pub fn create(ctx: Context<Create>, beneficiary: Pubkey, window_secs: i64) -> Result<()> {
        let w = &mut ctx.accounts.will;
        w.owner = ctx.accounts.owner.key();
        w.beneficiary = beneficiary;
        w.window = window_secs;
        w.last_checkin = Clock::get()?.unix_timestamp;
        Ok(())
    }

    pub fn deposit(ctx: Context<Deposit>, amount: u64) -> Result<()> {
        system_program::transfer(
            CpiContext::new(
                ctx.accounts.system_program.to_account_info(),
                system_program::Transfer {
                    from: ctx.accounts.owner.to_account_info(),
                    to: ctx.accounts.will.to_account_info(),
                },
            ),
            amount,
        )
    }

    pub fn checkin(ctx: Context<Checkin>) -> Result<()> {
        ctx.accounts.will.last_checkin = Clock::get()?.unix_timestamp;
        Ok(())
    }

    pub fn claim(ctx: Context<Claim>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let w = &ctx.accounts.will;
        require!(now > w.last_checkin + w.window, ErrorCode::StillAlive);
        let rent = Rent::get()?.minimum_balance(88);
        let info = ctx.accounts.will.to_account_info();
        let payout = info.lamports().saturating_sub(rent);
        **info.try_borrow_mut_lamports()? -= payout;
        **ctx.accounts.beneficiary.to_account_info().try_borrow_mut_lamports()? += payout;
        Ok(())
    }
}

#[account]
pub struct Will {
    pub owner: Pubkey,
    pub beneficiary: Pubkey,
    pub window: i64,
    pub last_checkin: i64,
}

#[derive(Accounts)]
pub struct Create<'info> {
    #[account(init, payer = owner, space = 88, seeds = [b"will", owner.key().as_ref()], bump)]
    pub will: Account<'info, Will>,
    #[account(mut)]
    pub owner: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Deposit<'info> {
    #[account(mut, seeds = [b"will", owner.key().as_ref()], bump)]
    pub will: Account<'info, Will>,
    #[account(mut)]
    pub owner: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Checkin<'info> {
    #[account(mut, has_one = owner)]
    pub will: Account<'info, Will>,
    pub owner: Signer<'info>,
}

#[derive(Accounts)]
pub struct Claim<'info> {
    #[account(mut)]
    pub will: Account<'info, Will>,
    /// CHECK: must equal the beneficiary stored in the will
    #[account(mut, address = will.beneficiary)]
    pub beneficiary: UncheckedAccount<'info>,
    pub caller: Signer<'info>,
}

#[error_code]
pub enum ErrorCode {
    #[msg("Owner is still alive")]
    StillAlive,
}
